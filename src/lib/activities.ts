import type {
  Activity,
  ActivityCategory,
  ActivityGoal,
  ActivityLog,
  ActivityMetric,
  CalendarActivityPlan,
  GoalPeriod,
  MetricAggregation,
  MetricKind,
  MetricValue,
} from '../types';
import { defaultAggregationFor, metricIsNumeric, GOAL_DURATION_METRIC } from '../types';
import { FALLBACK_COLOR } from './colors';
import { startOfWeek } from './calendar';
import { startOfDay, dateKey } from './time';

// Spor & hobi tarafının saf hesap katmanı. Bileşenler aktiviteyi "tanımaz";
// metrik tanımındaki `aggregation` alanına bakıp buradaki fonksiyonları
// çağırırlar. Yeni bir hobi eklendiğinde bu dosya da değişmez.

// --- Metrik kimliği ---

const TR_MAP: Record<string, string> = {
  ç: 'c', Ç: 'c', ğ: 'g', Ğ: 'g', ı: 'i', İ: 'i',
  ö: 'o', Ö: 'o', ş: 's', Ş: 's', ü: 'u', Ü: 'u',
};

/**
 * Metrik kimliği Firestore map anahtarı olur → nokta, boşluk ve Türkçe karakter
 * taşıyamaz. "Ortalama Nabız" → "ortalama-nabiz".
 */
export function slugify(input: string): string {
  const ascii = input
    .split('')
    .map((ch) => TR_MAP[ch] ?? ch)
    .join('');
  const slug = ascii
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'metrik';
}

/** Aynı aktivite içinde çakışmayan bir metrik kimliği üretir. */
export function uniqueMetricId(label: string, taken: string[]): string {
  const base = slugify(label);
  if (!taken.includes(base)) return base;
  let n = 2;
  while (taken.includes(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

// --- Birimler ---

export const DEFAULT_UNIT: Record<MetricKind, string> = {
  count: '',
  distance: 'km',
  weight: 'kg',
  duration: 'dk',
  rating: '',
  text: '',
  bool: '',
  option: '',
};

export function unitOf(metric: ActivityMetric): string {
  return metric.unit ?? DEFAULT_UNIT[metric.kind] ?? '';
}

// Birim serbest metin değil, türe uygun listeden seçilir. Kayıtlı bir ölçüde
// listede olmayan eski bir birim varsa (ör. "BPM") o da seçenek olarak kalır.
const UNIT_CHOICES: Partial<Record<MetricKind, string[]>> = {
  count: ['', 'adet', 'sayfa', 'tekrar', 'bölüm', 'parça', 'kez', 'adım', 'bpm', 'kcal'],
  distance: ['km', 'm', 'mil'],
  weight: ['kg', 'g', 'lb'],
  duration: ['dk', 'sa', 'sn'],
};

/** Türün birim seçenekleri; birimi olmayan türlerde (puan, metin…) boş. */
export function unitChoices(kind: MetricKind, current?: string): string[] {
  const base = UNIT_CHOICES[kind] ?? [];
  if (base.length === 0) return [];
  const cur = current?.trim();
  return cur && !base.includes(cur) ? [...base, cur] : base;
}

export function unitLabel(unit: string): string {
  return unit === '' ? 'Birimsiz' : unit;
}

// --- Özet türü ---

/** Türün anlamlı özetleri: puan toplanmaz, evet/hayır yalnızca sayılır, metin özetlenmez. */
export function aggregationsFor(kind: MetricKind): MetricAggregation[] {
  if (kind === 'rating') return ['avg', 'max', 'min', 'last'];
  if (kind === 'bool') return ['sum'];
  if (metricIsNumeric(kind)) return ['sum', 'avg', 'max', 'min', 'last'];
  return [];
}

/**
 * Hesapta kullanılan özet. Kayıtlı tercih türe uymuyorsa (eski "özetleme"
 * seçimi, puanda "toplam" gibi) türün varsayılanına düşer.
 */
export function effectiveAggregation(metric: ActivityMetric): MetricAggregation {
  const allowed = aggregationsFor(metric.kind);
  if (allowed.length === 0) return 'none';
  return allowed.includes(metric.aggregation)
    ? metric.aggregation
    : defaultAggregationFor(metric.kind);
}

// --- Değer okuma / biçimleme ---

/** Metrik değerini sayıya çevirir; sayısal olmayan/boş değerde null döner. */
export function numericValue(v: MetricValue | undefined): number | null {
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v.replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function roundFor(kind: MetricKind, n: number): string {
  if (kind === 'distance') return String(Math.round(n * 100) / 100);
  if (kind === 'weight' || kind === 'rating') return String(Math.round(n * 10) / 10);
  return String(Math.round(n));
}

/** Tek bir log değerinin gösterimi ("12.4 km", "Evet", "—"). */
export function formatValue(metric: ActivityMetric, v: MetricValue | undefined): string {
  if (v === undefined || v === null || v === '') return '—';
  if (metric.kind === 'bool') return v ? 'Evet' : 'Hayır';
  if (metric.kind === 'text' || metric.kind === 'option') return String(v);
  const n = numericValue(v);
  if (n === null) return String(v);
  const unit = unitOf(metric);
  return unit ? `${roundFor(metric.kind, n)} ${unit}` : roundFor(metric.kind, n);
}

/** Hesaplanmış bir özet sayısının gösterimi (birim eklenir, tür yuvarlar). */
export function formatAggregate(metric: ActivityMetric, n: number | null): string {
  if (n === null) return '—';
  if (metric.kind === 'bool') return `${Math.round(n)} kez`;
  // Ortalamada tam sayıya yuvarlamak bilgi kaybettirir (12,5 sayfa → 13).
  const text =
    effectiveAggregation(metric) === 'avg' && (metric.kind === 'count' || metric.kind === 'duration')
      ? String(Math.round(n * 10) / 10)
      : roundFor(metric.kind, n);
  const unit = unitOf(metric);
  return unit ? `${text} ${unit}` : text;
}

// --- Birleştirme (aggregation) ---

function lastValue(metric: ActivityMetric, logs: ActivityLog[]): number | null {
  let bestMs = -Infinity;
  let best: number | null = null;
  for (const log of logs) {
    const n = numericValue(log.values?.[metric.id]);
    if (n === null) continue;
    const ms = log.startedAt.toMillis();
    if (ms > bestMs) {
      bestMs = ms;
      best = n;
    }
  }
  return best;
}

/**
 * Bir metriğin log kümesi üzerindeki özet değeri. `aggregation` tanımı neyse
 * o uygulanır; sayısal olmayan metrik ve 'none' için null döner.
 */
export function aggregate(metric: ActivityMetric, logs: ActivityLog[]): number | null {
  const agg = effectiveAggregation(metric);
  if (agg === 'none') return null;

  const values: number[] = [];
  for (const log of logs) {
    const n = numericValue(log.values?.[metric.id]);
    if (n !== null) values.push(n);
  }
  if (values.length === 0) return null;

  switch (agg) {
    case 'sum':
      return values.reduce((a, b) => a + b, 0);
    case 'avg':
      return values.reduce((a, b) => a + b, 0) / values.length;
    case 'max':
      return Math.max(...values);
    case 'min':
      return Math.min(...values);
    case 'last':
      // logs kronolojik olmayabilir → en yeni kaydı ara.
      return lastValue(metric, logs);
    default:
      return null;
  }
}

/** Rekor kırılabilen metrikler: kartlarda ve rekor rozetlerinde kullanılır. */
export function isRecordMetric(metric: ActivityMetric): boolean {
  const agg = effectiveAggregation(metric);
  return agg === 'max' || agg === 'min';
}

// --- Dönem aralıkları ---

export interface Range {
  from: Date;
  to: Date; // hariç (exclusive)
}

/** `offset` kadar geri gidilmiş dönem aralığı (0 = içinde bulunulan dönem). */
export function periodRange(period: GoalPeriod, ref: Date, offset = 0): Range {
  if (period === 'week') {
    const from = startOfWeek(ref);
    from.setDate(from.getDate() - offset * 7);
    const to = new Date(from);
    to.setDate(to.getDate() + 7);
    return { from, to };
  }
  const from = new Date(ref.getFullYear(), ref.getMonth() - offset, 1);
  const to = new Date(from.getFullYear(), from.getMonth() + 1, 1);
  return { from, to };
}

export function logsInRange(logs: ActivityLog[], range: Range): ActivityLog[] {
  const fromMs = range.from.getTime();
  const toMs = range.to.getTime();
  return logs.filter((l) => {
    const ms = l.startedAt.toMillis();
    return ms >= fromMs && ms < toMs;
  });
}

export function logsOf(logs: ActivityLog[], activityId: string): ActivityLog[] {
  return logs.filter((l) => l.activityId === activityId);
}

/** Kayıtların düştüğü ayrı gün sayısı (frekans hedefleri için). */
export function activeDayCount(logs: ActivityLog[]): number {
  const days = new Set<string>();
  for (const l of logs) days.add(dateKey(l.startedAt.toDate()));
  return days.size;
}

// --- Özet ---

export interface MetricSummary {
  metric: ActivityMetric;
  value: number | null;
  text: string;
}

export interface ActivitySummary {
  logCount: number;
  dayCount: number;
  totalSec: number;
  metrics: MetricSummary[];
}

/** Bir aktivitenin verilen log kümesindeki özeti. */
export function summarize(activity: Activity, logs: ActivityLog[]): ActivitySummary {
  const metrics: MetricSummary[] = [];
  for (const metric of activity.metrics ?? []) {
    if (effectiveAggregation(metric) === 'none') continue;
    const value = aggregate(metric, logs);
    if (value === null) continue;
    metrics.push({ metric, value, text: formatAggregate(metric, value) });
  }
  return {
    logCount: logs.length,
    dayCount: activeDayCount(logs),
    totalSec: logs.reduce((sum, l) => sum + (l.durationSec ?? 0), 0),
    metrics,
  };
}


// --- Hedefler ---

export interface GoalProgress {
  current: number;
  target: number;
  ratio: number; // 0..1 arası kırpılmış
  met: boolean;
  label: string; // "18 / 20 km"
  unit: string;
}

function goalMetric(activity: Activity, goal: ActivityGoal): ActivityMetric | null {
  if (!goal.metricId) return null;
  return (activity.metrics ?? []).find((m) => m.id === goal.metricId) ?? null;
}

/** Hedefin sayacı: gün sayısı, toplam süre (dk) veya metriğin dönem toplamı. */
export function goalCurrent(
  activity: Activity,
  goal: ActivityGoal,
  logs: ActivityLog[],
): number {
  if (!goal.metricId) return activeDayCount(logs);
  if (goal.metricId === GOAL_DURATION_METRIC) {
    return Math.round(logs.reduce((s, l) => s + (l.durationSec ?? 0), 0) / 60);
  }
  const metric = goalMetric(activity, goal);
  if (!metric) return 0;
  let sum = 0;
  for (const l of logs) {
    const n = numericValue(l.values?.[metric.id]);
    if (n !== null) sum += n;
  }
  return sum;
}

export function goalUnit(activity: Activity, goal: ActivityGoal): string {
  if (!goal.metricId) return 'gün';
  if (goal.metricId === GOAL_DURATION_METRIC) return 'dk';
  const metric = goalMetric(activity, goal);
  return metric ? unitOf(metric) : '';
}

export function goalLabel(activity: Activity, goal: ActivityGoal): string {
  if (!goal.metricId) return 'Gün sayısı';
  if (goal.metricId === GOAL_DURATION_METRIC) return 'Toplam süre';
  return goalMetric(activity, goal)?.label ?? 'Metrik';
}

export function goalProgress(
  activity: Activity,
  goal: ActivityGoal,
  logs: ActivityLog[],
): GoalProgress {
  const current = goalCurrent(activity, goal, logs);
  const target = goal.target > 0 ? goal.target : 1;
  const unit = goalUnit(activity, goal);
  const rounded = Math.round(current * 10) / 10;
  return {
    current: rounded,
    target: goal.target,
    ratio: Math.max(0, Math.min(1, current / target)),
    // "en fazla" hedefinde başarı, sınırı aşmamaktır.
    met: goal.mode === 'atMost' ? current <= goal.target : current >= goal.target,
    label: unit ? `${rounded} / ${goal.target} ${unit}` : `${rounded} / ${goal.target}`,
    unit,
  };
}

/**
 * Art arda kaç dönem hedef tutturuldu. Haftalık seri kullanılır; günlük seri
 * bir gün hastalanınca kırılır ve kullanıcıyı sistemden koparır.
 *
 * İçinde bulunulan dönem henüz bitmediği için tutmadıysa seriyi kırmaz,
 * yalnızca sayılmaz.
 */
export function goalStreak(
  activity: Activity,
  goal: ActivityGoal,
  logs: ActivityLog[],
  now = new Date(),
): number {
  const scoped = logsOf(logs, goal.activityId);
  let streak = 0;
  for (let offset = 0; offset < 260; offset += 1) {
    const range = periodRange(goal.period, now, offset);
    const inRange = logsInRange(scoped, range);
    // Hiç kayıt yoksa "en fazla" hedefi teknik olarak tutar; boş geçmiş dönemi
    // seri saymak yanıltıcı olur → orada seriyi kes.
    const empty = inRange.length === 0;
    const met = goalProgress(activity, goal, inRange).met && !(empty && goal.mode === 'atMost');
    if (met) {
      streak += 1;
      continue;
    }
    if (offset === 0) continue; // içinde bulunulan dönem hâlâ sürüyor
    break;
  }
  return streak;
}

// --- Renk & durum ---

export function activityColor(activity?: Activity | null): string {
  return activity?.color ?? FALLBACK_COLOR;
}

/** Bugün kaydı var mı (kartta "bugün yapıldı" rozeti). */
export function doneToday(logs: ActivityLog[], now = new Date()): boolean {
  const key = dateKey(startOfDay(now));
  return logs.some((l) => dateKey(l.startedAt.toDate()) === key);
}

// --- Takvim planları ---

/**
 * Plandaki hedeflerin kısa gösterimi ("5 km", "3 set · 60 kg").
 * Metrik sırası aktivite tanımından gelir → kullanıcının kendi önceliği korunur.
 */
export function planTargetText(
  activity: Activity | undefined,
  plan: Pick<CalendarActivityPlan, 'targets'>,
  limit = 2,
): string {
  if (!activity || !plan.targets) return '';
  const parts: string[] = [];
  for (const metric of activity.metrics ?? []) {
    const v = plan.targets[metric.id];
    if (v === undefined) continue;
    parts.push(formatAggregate(metric, v));
    if (parts.length >= limit) break;
  }
  return parts.join(' · ');
}

export interface PlanAdherence {
  planned: number;
  done: number;
  ratio: number; // 0..1; plan yoksa 0
}

/**
 * "Planladım vs yaptım": geçmiş planların kaçı gerçek bir kayda bağlandı.
 * Henüz başlamamış planlar sayılmaz — gelecek bir planı "kaçırılmış" saymak
 * oranı anlamsız biçimde düşürürdü.
 */
export function planAdherence(
  plans: CalendarActivityPlan[],
  now = new Date(),
): PlanAdherence {
  const past = plans.filter((p) => p.startsAt.toMillis() <= now.getTime());
  const done = past.filter((p) => !!p.logId || (p.completion ?? 0) >= 100).length;
  return {
    planned: past.length,
    done,
    ratio: past.length === 0 ? 0 : done / past.length,
  };
}

export function plansOf(
  plans: CalendarActivityPlan[],
  activityId: string,
): CalendarActivityPlan[] {
  return plans.filter((p) => p.activityId === activityId);
}

/** Plan gerçekleşmiş sayılır mı (kayda bağlı ya da elle %100). */
export function planIsDone(plan: CalendarActivityPlan): boolean {
  return !!plan.logId || (plan.completion ?? 0) >= 100;
}

export function plansInRange(
  plans: CalendarActivityPlan[],
  range: Range,
): CalendarActivityPlan[] {
  const fromMs = range.from.getTime();
  const toMs = range.to.getTime();
  return plans.filter((p) => {
    const ms = p.startsAt.toMillis();
    return ms >= fromMs && ms < toMs;
  });
}

// --- İstatistik yardımcıları ---
// Spor ve hobi ayrı sayfalarda yaşıyor; ikisi de bu fonksiyonları kullanır,
// tek fark hangi kategorinin aktiviteleriyle çağrıldıkları.

export function activitiesOfCategory(
  activities: Activity[],
  category: ActivityCategory,
): Activity[] {
  return activities.filter((a) => a.category === category);
}

/** Verilen aktivite kümesine ait kayıtlar. */
export function logsOfActivities(
  logs: ActivityLog[],
  activities: Activity[],
): ActivityLog[] {
  const ids = new Set(activities.map((a) => a.id));
  return logs.filter((l) => ids.has(l.activityId));
}

export function plansOfActivities(
  plans: CalendarActivityPlan[],
  activities: Activity[],
): CalendarActivityPlan[] {
  const ids = new Set(activities.map((a) => a.id));
  return plans.filter((p) => ids.has(p.activityId));
}

export interface TrendBucket {
  label: string;
  range: Range;
  sec: number;
  count: number;
  days: number;
}

const WEEK_LABEL = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short' });
const MONTH_LABEL = new Intl.DateTimeFormat('tr-TR', { month: 'short' });

/** Son `count` dönem, eskiden yeniye (grafik soldan sağa okunur). */
export function trendBuckets(
  logs: ActivityLog[],
  period: GoalPeriod,
  count: number,
  now = new Date(),
): TrendBucket[] {
  const buckets: TrendBucket[] = [];
  for (let offset = count - 1; offset >= 0; offset -= 1) {
    const range = periodRange(period, now, offset);
    const inRange = logsInRange(logs, range);
    buckets.push({
      label:
        period === 'week' ? WEEK_LABEL.format(range.from) : MONTH_LABEL.format(range.from),
      range,
      sec: inRange.reduce((s, l) => s + (l.durationSec ?? 0), 0),
      count: inRange.length,
      days: activeDayCount(inRange),
    });
  }
  return buckets;
}

export interface ActivityRecord {
  activity: Activity;
  metric: ActivityMetric;
  value: number;
  text: string;
}

/**
 * Rekorlar: `aggregation` alanı max/min olan her metrik bir rekor adayıdır.
 * Sayfa hangi aktivitenin nesi rekordur bilmez — tanım söyler.
 */
export function activityRecords(
  activities: Activity[],
  logs: ActivityLog[],
): ActivityRecord[] {
  const out: ActivityRecord[] = [];
  for (const activity of activities) {
    const own = logsOf(logs, activity.id);
    if (own.length === 0) continue;
    for (const metric of activity.metrics ?? []) {
      if (!isRecordMetric(metric)) continue;
      const value = aggregate(metric, own);
      if (value === null) continue;
      out.push({ activity, metric, value, text: formatAggregate(metric, value) });
    }
  }
  return out;
}

export interface DayStreak {
  current: number;
  longest: number;
}

/**
 * Aktivite yapılan ardışık gün serisi. Bugün henüz yapılmadıysa seri kırılmaz
 * (gün sürüyor) — dünden geriye sayılır.
 */
export function dayStreak(logs: ActivityLog[], now = new Date()): DayStreak {
  const days = new Set<string>();
  for (const l of logs) days.add(dateKey(l.startedAt.toDate()));
  if (days.size === 0) return { current: 0, longest: 0 };

  const sorted = [...days].sort();
  let longest = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i += 1) {
    const prev = new Date(`${sorted[i - 1]}T00:00:00`);
    const cur = new Date(`${sorted[i]}T00:00:00`);
    const diff = Math.round((cur.getTime() - prev.getTime()) / 86400000);
    run = diff === 1 ? run + 1 : 1;
    if (run > longest) longest = run;
  }

  let current = 0;
  const cursor = startOfDay(now);
  if (!days.has(dateKey(cursor))) cursor.setDate(cursor.getDate() - 1);
  while (days.has(dateKey(cursor))) {
    current += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return { current, longest };
}

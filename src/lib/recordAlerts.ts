import { dateKey, startOfDay } from './time';
import { startOfWeek } from './calendar';
import type { BestDays, DayRecord, RecordsSummary } from './records';

export type RecordScope = 'week' | 'month' | 'allTime';
export type RecordMetric = 'studyTime' | 'questions';

export const SCOPE_LABEL: Record<RecordScope, string> = {
  week: 'Haftalık',
  month: 'Aylık',
  allTime: 'Tüm Zamanlar',
};

export const METRIC_LABEL: Record<RecordMetric, string> = {
  studyTime: 'En çok çalışma',
  questions: 'En çok soru',
};

export interface BrokenRecord {
  scope: RecordScope;
  metric: RecordMetric;
  value: number; // çalışma için saniye, soru için adet
}

// localStorage'da tutulan referans: her kapsam+metrik için dönem + değer + rekor günü.
export interface BaselineEntry {
  period: string;
  value: number;
  bestKey: string | null;
}
export type RecordsBaseline = Record<string, BaselineEntry>;

const SCOPES: RecordScope[] = ['week', 'month', 'allTime'];
const METRICS: RecordMetric[] = ['studyTime', 'questions'];
const SCOPE_RANK: Record<RecordScope, number> = { week: 0, month: 1, allTime: 2 };

function periodFor(scope: RecordScope, now: Date): string {
  if (scope === 'allTime') return 'all';
  if (scope === 'month') return `${now.getFullYear()}-${now.getMonth()}`;
  return dateKey(startOfWeek(now));
}

function bestOfScope(summary: RecordsSummary, scope: RecordScope): BestDays {
  return scope === 'week' ? summary.week : scope === 'month' ? summary.month : summary.allTime;
}

function recordFor(bd: BestDays, metric: RecordMetric): DayRecord | null {
  return metric === 'studyTime' ? bd.studyTime : bd.questions;
}

function key(scope: RecordScope, metric: RecordMetric): string {
  return `${scope}:${metric}`;
}

/**
 * Önceki referansa göre kırılan (genel/toplam) rekorları bulur ve güncel referansı döner.
 *
 * Kural: bir kapsam+metrik, bugünkü değer aynı dönemdeki önceki en iyiyi geçtiyse
 * "kırıldı" sayılır. Dönem değiştiyse (yeni hafta/ay) referans sessizce sıfırlanır
 * (yeni dönemin ilk günü tek başına rekor sayılmaz). `prev` yoksa (ilk kez) sessizce kurulur.
 */
export function detectBrokenRecords(
  prev: RecordsBaseline | null,
  summary: RecordsSummary,
  now: Date = new Date(),
): { broken: BrokenRecord[]; baseline: RecordsBaseline } {
  const todayKey = dateKey(startOfDay(now));
  const baseline: RecordsBaseline = {};
  const broken: BrokenRecord[] = [];

  for (const scope of SCOPES) {
    const bd = bestOfScope(summary, scope);
    const period = periodFor(scope, now);
    for (const metric of METRICS) {
      const rec = recordFor(bd, metric);
      const value = rec?.value ?? 0;
      const bestKey = rec?.key ?? null;
      const k = key(scope, metric);
      baseline[k] = { period, value, bestKey };

      if (!prev) continue; // ilk kez → sessiz kurulum
      const p = prev[k];
      const samePeriod = !!p && p.period === period;
      const effectivePrev = samePeriod ? p!.value : 0;
      const prevWasToday = samePeriod && p!.bestKey === todayKey;
      // Bugün, aynı dönemdeki (sıfır olmayan) önceki en iyiyi GEÇİP yeni rekor
      // sahibi olduysa bildir. Aynı günün kendi rekorunu büyütmesi tekrar saymaz.
      if (effectivePrev > 0 && value > effectivePrev && bestKey === todayKey && !prevWasToday) {
        broken.push({ scope, metric, value });
      }
    }
  }

  return { broken, baseline };
}

// Aynı metrik birden çok kapsamda kırıldıysa yalnızca en yüksek kapsamı bırak
// (tüm zamanlar > aylık > haftalık). All-time kırıldıysa zaten ay/haftayı da kırar.
export function dedupeHighestScope(broken: BrokenRecord[]): BrokenRecord[] {
  const byMetric = new Map<RecordMetric, BrokenRecord>();
  for (const b of broken) {
    const cur = byMetric.get(b.metric);
    if (!cur || SCOPE_RANK[b.scope] > SCOPE_RANK[cur.scope]) byMetric.set(b.metric, b);
  }
  return [...byMetric.values()];
}

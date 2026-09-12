import type {
  ActiveWorkout,
  Exercise,
  MuscleGroup,
  SessionEntry,
  SessionSet,
  TemplateItem,
  Workout,
  WorkoutTemplate,
} from '../types';
import { MUSCLE_GROUPS, MUSCLE_GROUP_LABEL, exerciseTypeOf } from '../types';
import { EXERCISE_CATALOG } from './exerciseCatalog';

// Sporun saf hesap katmanı: egzersiz listesi, şablon → antrenman dönüşümü,
// "bu seti dolu say" kuralı, kaydetme temizliği ve "geçen sefer ne yaptım".
// Bileşenler bu kuralları kendileri yeniden yazmaz.

// --- Egzersiz listesi ---

/** Hazır katalog ile kullanıcının eklediği egzersizleri tek listede birleştirir. */
export function mergeExercises(custom: Exercise[]): Exercise[] {
  const catalog: Exercise[] = EXERCISE_CATALOG.map((c) => ({
    id: c.id,
    name: c.name,
    group: c.group,
    weighted: c.weighted,
  }));
  return [...catalog, ...custom].sort((a, b) => a.name.localeCompare(b.name, 'tr'));
}

export interface ExerciseGroupSection {
  group: MuscleGroup;
  label: string;
  items: Exercise[];
}

/** Seçiciyi kas grubuna göre bölümler; boş gruplar düşer. */
export function groupExercises(all: Exercise[]): ExerciseGroupSection[] {
  const sections: ExerciseGroupSection[] = [];
  for (const group of MUSCLE_GROUPS) {
    const items = all.filter((e) => e.group === group);
    if (items.length === 0) continue;
    sections.push({ group, label: MUSCLE_GROUP_LABEL[group], items });
  }
  return sections;
}

/** Türkçe karakterleri ASCII'ye indirger: "Göğüs" ile "gogus" eşleşsin. */
export function normalizeText(s: string): string {
  return s
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i')
    .replace(/ş/g, 's')
    .replace(/ğ/g, 'g')
    .replace(/ü/g, 'u')
    .replace(/ö/g, 'o')
    .replace(/ç/g, 'c');
}

export function matchesQuery(name: string, query: string): boolean {
  return normalizeText(name).includes(normalizeText(query.trim()));
}

// --- Şablon → antrenman ---

let keySeq = 0;

/** Oturum içi kararlı anahtar (kardiyo kronometresi hangi girişe ait, gibi). */
export function newKey(): string {
  keySeq += 1;
  return `${Date.now().toString(36)}${keySeq.toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/** Egzersizden şablon satırı: kuvvet 3 set, kardiyo yalnızca süre. */
export function itemFromExercise(ex: Exercise): TemplateItem {
  const type = exerciseTypeOf(ex.group);
  if (type === 'cardio') return { exerciseId: ex.id, name: ex.name, type };
  return { exerciseId: ex.id, name: ex.name, type, weighted: ex.weighted, sets: 3 };
}

/** Şablon satırından antrenman girişi: planlanan sayıda boş set açılır. */
export function entryFromItem(item: TemplateItem): SessionEntry {
  const base: SessionEntry = {
    key: newKey(),
    exerciseId: item.exerciseId,
    name: item.name,
    type: item.type,
    weighted: item.weighted,
    sets: [],
  };
  if (item.type === 'cardio') return { ...base, targetMinutes: item.targetMinutes };
  return {
    ...base,
    sets: Array.from({ length: Math.max(1, item.sets ?? 3) }, () => ({})),
    targetReps: item.targetReps,
    targetWeight: item.targetWeight,
  };
}

export function entriesFromTemplate(template?: WorkoutTemplate | null): SessionEntry[] {
  return (template?.items ?? []).map(entryFromItem);
}

/** "+ Ekstra hareket": şablona yazılmaz, yalnızca bu antrenmana eklenir. */
export function extraEntry(ex: Exercise): SessionEntry {
  return { ...entryFromItem(itemFromExercise(ex)), extra: true };
}

/** Kayıttan düzenlemeye açılan girişlere anahtar verir. */
export function withKeys(entries: SessionEntry[]): SessionEntry[] {
  return entries.map((e) => (e.key ? e : { ...e, key: newKey() }));
}

// --- Dolu / boş ---
// Hiçbir hareket ve set zorunlu değil: kaydedilirken boş olanlar düşer.

export function isSetFilled(s: SessionSet): boolean {
  return (s.reps ?? 0) > 0 || (s.weight ?? 0) > 0;
}

export function isEntryFilled(e: SessionEntry): boolean {
  return e.type === 'cardio' ? (e.durationSec ?? 0) > 0 : e.sets.some(isSetFilled);
}

export function hasAnyData(entries: SessionEntry[]): boolean {
  return entries.some(isEntryFilled);
}

/** Canlı ekrandaki ilerleme: dolu set (kardiyoda süre girilmiş hareket) / toplam. */
export function sessionProgress(entries: SessionEntry[]): { done: number; total: number } {
  let done = 0;
  let total = 0;
  for (const e of entries) {
    if (e.type === 'cardio') {
      total += 1;
      if ((e.durationSec ?? 0) > 0) done += 1;
    } else {
      total += e.sets.length;
      done += e.sets.filter(isSetFilled).length;
    }
  }
  return { done, total };
}

// --- Hızlı doldurma (✓) ---

export interface LastPerformance {
  date: Date;
  best?: SessionSet;
  durationSec?: number;
}

/**
 * ✓'ye basınca yazılacak ve boş kutularda silik ipucu olarak görünen değerler.
 * Öncelik: bu hareketin bir önceki dolu seti → şablon hedefi → geçen antrenman.
 * Önceki set öne geçer: setler arasında kiloyu artırdıysan sonraki set onu izlesin.
 */
export function suggestedSet(
  entry: SessionEntry,
  setIndex: number,
  last?: LastPerformance,
): SessionSet {
  let prev: SessionSet | undefined;
  for (let i = setIndex - 1; i >= 0; i -= 1) {
    if (isSetFilled(entry.sets[i])) {
      prev = entry.sets[i];
      break;
    }
  }
  return {
    reps: prev?.reps ?? entry.targetReps ?? last?.best?.reps,
    weight:
      entry.weighted === false
        ? undefined
        : (prev?.weight ?? entry.targetWeight ?? last?.best?.weight),
  };
}

// --- Kaydetme ---

/**
 * Firestore'a yazılacak hâl: boş setler ve boş hareketler düşer, oturum
 * anahtarı atılır, undefined alan kalmaz (Firestore reddeder).
 */
export function cleanEntries(entries: SessionEntry[]): SessionEntry[] {
  const out: SessionEntry[] = [];
  for (const e of entries) {
    const base: SessionEntry = {
      exerciseId: e.exerciseId,
      name: e.name.trim() || 'Hareket',
      type: e.type,
      sets: [],
    };
    if (e.weighted === false) base.weighted = false;
    if (e.extra) base.extra = true;

    if (e.type === 'cardio') {
      const sec = Math.round(e.durationSec ?? 0);
      if (sec <= 0) continue;
      base.durationSec = sec;
      if (e.targetMinutes) base.targetMinutes = e.targetMinutes;
    } else {
      const sets = e.sets.filter(isSetFilled).map((s) => {
        const set: SessionSet = {};
        if ((s.reps ?? 0) > 0) set.reps = Math.round(s.reps as number);
        if ((s.weight ?? 0) > 0) set.weight = Math.round((s.weight as number) * 100) / 100;
        return set;
      });
      if (sets.length === 0) continue;
      base.sets = sets;
      if (e.targetReps) base.targetReps = e.targetReps;
      if (e.targetWeight) base.targetWeight = e.targetWeight;
    }
    out.push(base);
  }
  return out;
}

/** Çalışan kardiyo kronometresini durdurup geçen süreyi girişine yazar. */
export function commitCardio(state: ActiveWorkout, now = Date.now()): ActiveWorkout {
  if (!state.cardio) return state;
  const { key, startedAt } = state.cardio;
  const add = Math.max(0, Math.round((now - startedAt) / 1000));
  return {
    ...state,
    cardio: null,
    entries: state.entries.map((e) =>
      e.key === key ? { ...e, durationSec: (e.durationSec ?? 0) + add } : e,
    ),
  };
}

// --- Özet & biçim ---

export interface WorkoutSummary {
  exercises: number;
  sets: number;
  volume: number;
  cardioSec: number;
}

export function summarizeEntries(entries: SessionEntry[]): WorkoutSummary {
  let exercises = 0;
  let sets = 0;
  let volume = 0;
  let cardioSec = 0;
  for (const e of entries) {
    if (!isEntryFilled(e)) continue;
    exercises += 1;
    if (e.type === 'cardio') {
      cardioSec += e.durationSec ?? 0;
    } else {
      for (const s of e.sets) {
        if (!isSetFilled(s)) continue;
        sets += 1;
        volume += (s.reps ?? 0) * (s.weight ?? 0);
      }
    }
  }
  return { exercises, sets, volume, cardioSec };
}

/** Kiloda Türkçe ondalık: 62,5. */
export function formatKg(n: number): string {
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 100) / 100).replace('.', ',');
}

export function formatSet(s: SessionSet): string {
  const reps = s.reps ?? 0;
  const w = s.weight ?? 0;
  if (reps > 0 && w > 0) return `${reps} × ${formatKg(w)} kg`;
  if (reps > 0) return `${reps} tekrar`;
  if (w > 0) return `${formatKg(w)} kg`;
  return '—';
}

export function formatMinutes(sec: number): string {
  const mins = Math.round(sec / 60);
  if (mins < 1) return '<1 dk';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h && m) return `${h} sa ${m} dk`;
  if (h) return `${h} sa`;
  return `${m} dk`;
}

/** Şablon satırının kısa hâli: "3 × 8 · 60 kg", "3 set", "20 dk". */
export function formatItemTarget(item: TemplateItem): string {
  if (item.type === 'cardio') return item.targetMinutes ? `${item.targetMinutes} dk` : 'Süre';
  const sets = item.sets ?? 3;
  const head = item.targetReps ? `${sets} × ${item.targetReps}` : `${sets} set`;
  return item.targetWeight ? `${head} · ${formatKg(item.targetWeight)} kg` : head;
}

/** Antrenman girişindeki hedef ipucu ("8 tekrar · 60 kg"); hedef yoksa boş. */
export function formatEntryTarget(entry: SessionEntry): string {
  if (entry.type === 'cardio') return entry.targetMinutes ? `${entry.targetMinutes} dk` : '';
  const parts: string[] = [];
  if (entry.targetReps) parts.push(`${entry.targetReps} tekrar`);
  if (entry.targetWeight) parts.push(`${formatKg(entry.targetWeight)} kg`);
  return parts.join(' · ');
}

// --- Geçmiş ---

function bestSet(sets: SessionSet[]): SessionSet | undefined {
  let best: SessionSet | undefined;
  for (const s of sets) {
    if (!isSetFilled(s)) continue;
    if (!best) {
      best = s;
      continue;
    }
    const w = s.weight ?? 0;
    const bw = best.weight ?? 0;
    if (w > bw || (w === bw && (s.reps ?? 0) > (best.reps ?? 0))) best = s;
  }
  return best;
}

/**
 * Her hareketin son yapılışı, tek geçişte. Salonda ekrana bakarken en çok işe
 * yarayan bilgi bu — neyi geçmen gerektiğini söyler. Harita bir kez kurulur;
 * set girerken her tuşta tüm geçmiş yeniden taranmaz.
 */
export function lastPerformanceMap(
  workouts: Workout[],
  excludeWorkoutId?: string,
): Record<string, LastPerformance> {
  const out: Record<string, LastPerformance> = {};
  const seen: Record<string, number> = {};
  for (const w of workouts) {
    if (excludeWorkoutId && w.id === excludeWorkoutId) continue;
    const ms = w.startedAt.toMillis();
    for (const e of w.entries ?? []) {
      if (!isEntryFilled(e)) continue;
      if (seen[e.exerciseId] !== undefined && seen[e.exerciseId] >= ms) continue;
      seen[e.exerciseId] = ms;
      out[e.exerciseId] = {
        date: w.startedAt.toDate(),
        best: e.type === 'cardio' ? undefined : bestSet(e.sets),
        durationSec: e.type === 'cardio' ? e.durationSec : undefined,
      };
    }
  }
  return out;
}

/** Şablon başına en son yapılma tarihi (kartta "Son: Dün"). */
export function lastDoneByTemplate(workouts: Workout[]): Record<string, Date> {
  const out: Record<string, Date> = {};
  for (const w of workouts) {
    if (!w.templateId) continue;
    const d = w.startedAt.toDate();
    if (!out[w.templateId] || out[w.templateId] < d) out[w.templateId] = d;
  }
  return out;
}

export function templateSummary(t: WorkoutTemplate, max = 3): string {
  const names = (t.items ?? []).map((i) => i.name);
  if (names.length === 0) return 'Hareket yok';
  const head = names.slice(0, max).join(' · ');
  return names.length > max ? `${head} · +${names.length - max}` : head;
}

export function templateSetCount(t: WorkoutTemplate): number {
  return (t.items ?? []).reduce(
    (sum, i) => sum + (i.type === 'cardio' ? 0 : (i.sets ?? 3)),
    0,
  );
}

/** "Bugün", "Dün", "3 gün önce", sonra "12 Eyl". */
export function relativeDay(date: Date, now = new Date()): string {
  const day = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const diff = Math.round((day(now) - day(date)) / 86400000);
  if (diff === 0) return 'Bugün';
  if (diff === 1) return 'Dün';
  if (diff > 1 && diff < 7) return `${diff} gün önce`;
  return date.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });
}

/** Takvimde antrenman planlarının rengi (şablonların kendi rengi yok). */
export const WORKOUT_COLOR = '#f97316';

import { Timestamp } from 'firebase/firestore';
import type { Exam, ExamKind, ExamPlace, ExamResult, Session } from '../types';
import { EXAM_PLACES } from '../types';

/**
 * Deneme ders şablonu (sabit).
 *
 * Giriş her zaman "yaprak" ders üzerinden yapılır: bir bölümün alt dersleri
 * varsa (ör. TYT Sosyal → Tarih/Coğrafya/Felsefe/Din) doğru-yanlış onlara
 * girilir, bölüm neti alt derslerin toplamıdır. Alt dersi olmayan bölümde
 * (ör. TYT Türkçe) bölümün kendisi tek yapraktır.
 *
 * Yaprak kimlikleri Firestore map anahtarı olarak kullanılır → tire ile
 * yazılır, nokta içermez.
 */
export interface ExamLeaf {
  id: string;
  name: string;
  count: number; // soru sayısı
}

export interface ExamSection {
  id: string;
  name: string;
  short: string; // dar tablo başlıkları için
  color: string;
  leaves: ExamLeaf[];
}

const TYT_SECTIONS: ExamSection[] = [
  {
    id: 'tyt-turkce',
    name: 'Türkçe',
    short: 'Türkçe',
    color: '#3b7dff',
    leaves: [{ id: 'tyt-turkce', name: 'Türkçe', count: 40 }],
  },
  {
    id: 'tyt-sosyal',
    name: 'Sosyal Bilimler',
    short: 'Sosyal',
    color: '#f59e0b',
    leaves: [
      { id: 'tyt-sosyal-tarih', name: 'Tarih', count: 5 },
      { id: 'tyt-sosyal-cografya', name: 'Coğrafya', count: 5 },
      { id: 'tyt-sosyal-felsefe', name: 'Felsefe', count: 5 },
      { id: 'tyt-sosyal-din', name: 'Din Kültürü', count: 5 },
    ],
  },
  {
    id: 'tyt-matematik',
    name: 'Temel Matematik',
    short: 'Matematik',
    color: '#6366f1',
    leaves: [
      { id: 'tyt-matematik-mat', name: 'Matematik', count: 30 },
      { id: 'tyt-matematik-geo', name: 'Geometri', count: 10 },
    ],
  },
  {
    id: 'tyt-fen',
    name: 'Fen Bilimleri',
    short: 'Fen',
    color: '#10b981',
    leaves: [
      { id: 'tyt-fen-fizik', name: 'Fizik', count: 7 },
      { id: 'tyt-fen-kimya', name: 'Kimya', count: 7 },
      { id: 'tyt-fen-biyoloji', name: 'Biyoloji', count: 6 },
    ],
  },
];

const AYT_SECTIONS: ExamSection[] = [
  {
    id: 'ayt-matematik',
    name: 'Matematik',
    short: 'Matematik',
    color: '#6366f1',
    leaves: [
      { id: 'ayt-matematik-mat', name: 'Matematik', count: 30 },
      { id: 'ayt-matematik-geo', name: 'Geometri', count: 10 },
    ],
  },
  {
    id: 'ayt-fizik',
    name: 'Fizik',
    short: 'Fizik',
    color: '#3b7dff',
    leaves: [{ id: 'ayt-fizik', name: 'Fizik', count: 14 }],
  },
  {
    id: 'ayt-kimya',
    name: 'Kimya',
    short: 'Kimya',
    color: '#f97316',
    leaves: [{ id: 'ayt-kimya', name: 'Kimya', count: 13 }],
  },
  {
    id: 'ayt-biyoloji',
    name: 'Biyoloji',
    short: 'Biyoloji',
    color: '#10b981',
    leaves: [{ id: 'ayt-biyoloji', name: 'Biyoloji', count: 13 }],
  },
];

export const EXAM_SECTIONS: Record<ExamKind, ExamSection[]> = {
  tyt: TYT_SECTIONS,
  ayt: AYT_SECTIONS,
};

/** Nokta/rozet dolgusu: denemenin nerede çözüldüğüne göre renk. */
export const PLACE_COLOR: Record<ExamPlace, string> = {
  school: '#f59e0b', // amber
  course: '#8b5cf6', // mor
  home: '#14b8a6', // teal
};

/** Bölümün toplam soru sayısı. */
export function sectionCount(section: ExamSection): number {
  return section.leaves.reduce((n, l) => n + l.count, 0);
}

/** Sınav türünün toplam soru sayısı (TYT 120, AYT 80). */
export function kindCount(kind: ExamKind): number {
  return EXAM_SECTIONS[kind].reduce((n, s) => n + sectionCount(s), 0);
}

/** Bölüm tek yapraklı mı (alt ders kırılımı yok). */
export function isFlat(section: ExamSection): boolean {
  return section.leaves.length === 1 && section.leaves[0].id === section.id;
}

export function allLeaves(kind: ExamKind): ExamLeaf[] {
  return EXAM_SECTIONS[kind].flatMap((s) => s.leaves);
}

const LEAF_INDEX: Record<ExamKind, Map<string, { leaf: ExamLeaf; section: ExamSection }>> = {
  tyt: new Map(),
  ayt: new Map(),
};
for (const kind of ['tyt', 'ayt'] as ExamKind[]) {
  for (const section of EXAM_SECTIONS[kind]) {
    for (const leaf of section.leaves) LEAF_INDEX[kind].set(leaf.id, { leaf, section });
  }
}

export function findLeaf(kind: ExamKind, leafId: string) {
  return LEAF_INDEX[kind].get(leafId) ?? null;
}

// --- Net hesabı: 4 yanlış 1 doğruyu götürür ---

export const WRONG_PENALTY = 4;

export function netOf(r: ExamResult | undefined): number {
  if (!r) return 0;
  return (r.correct || 0) - (r.wrong || 0) / WRONG_PENALTY;
}

export function blankOf(r: ExamResult | undefined, count: number): number {
  if (!r) return count;
  return Math.max(0, count - (r.correct || 0) - (r.wrong || 0));
}

/** Girilmemiş yapraklar 0 net sayılır (o ders hiç çözülmemiş olabilir). */
export function leafNet(exam: Exam, leafId: string): number {
  return netOf(exam.results?.[leafId]);
}

export function sectionNet(exam: Exam, section: ExamSection): number {
  return section.leaves.reduce((n, l) => n + leafNet(exam, l.id), 0);
}

export function totalNet(exam: Exam): number {
  return EXAM_SECTIONS[exam.kind].reduce((n, s) => n + sectionNet(exam, s), 0);
}

/** Bir yaprağa hiç giriş yapılmamışsa o deneme istatistiklerde sayılmaz. */
export function hasLeaf(exam: Exam, leafId: string): boolean {
  return exam.results?.[leafId] != null;
}

export function hasSection(exam: Exam, section: ExamSection): boolean {
  return section.leaves.some((l) => hasLeaf(exam, l.id));
}

/** Hiçbir derse doğru/yanlış girilmemişse sonuç bekleniyor demektir. */
export function hasResults(exam: Exam): boolean {
  return Object.keys(exam.results ?? {}).length > 0;
}

/** Net biçimi: 32 → "32", 32.25 → "32,25". */
export function formatNet(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return rounded.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
}

/** Sıralama biçimi: 12480 → "12.480". */
export function formatRank(n: number): string {
  return n.toLocaleString('tr-TR');
}

// --- YKS27 istatistik senkronu ---

/** Denemelerin grafiklerde tek dilim olarak görünmesi için sanal ders kimliği. */
export const EXAM_SUBJECT_ID = '__exam__';

/** Resmi süreler (dakika). Formda varsayılan gelir, değiştirilebilir. */
export const OFFICIAL_DURATION_MIN: Record<ExamKind, number> = { tyt: 165, ayt: 180 };

/**
 * Senkronlu denemeyi istatistiğin anladığı oturum biçimine çevirir. Soru sayısı
 * sonuç girilene kadar türün tamamıdır (TYT 120, AYT 80); sonuç girilince yalnızca
 * girilen derslerin soruları sayılır. Doğru oranı yalnızca girilen sonuçlardan
 * hesaplanır (`gradedCount`).
 */
export function examToSession(exam: Exam): Session | null {
  if (!exam.syncStats) return null;
  let graded = 0;
  let correct = 0;
  for (const leaf of allLeaves(exam.kind)) {
    const r = exam.results?.[leaf.id];
    if (!r) continue;
    graded += leaf.count;
    correct += r.correct || 0;
  }
  const durationSec = exam.durationSec ?? OFFICIAL_DURATION_MIN[exam.kind] * 60;
  // Saati bilinmeyen deneme, manuel girişlerdeki gibi öğlen 12:00'de biter.
  const startedAt =
    exam.startedAt ?? Timestamp.fromMillis(exam.takenAt.toMillis() - durationSec * 1000);
  const endedAt =
    exam.endedAt ?? Timestamp.fromMillis(startedAt.toMillis() + durationSec * 1000);
  return {
    id: `exam:${exam.id}`,
    type: 'mock',
    entryMode: 'manual',
    subjectId: EXAM_SUBJECT_ID,
    startedAt,
    endedAt,
    durationSec,
    questionCount: graded > 0 ? graded : kindCount(exam.kind),
    correctCount: correct,
    gradedCount: graded,
    note: exam.name,
  };
}

// --- Seri (grafik/tablo) tanımı ---
// "Toplam", bir bölüm ya da bir alt ders: hepsi aynı arayüzle çizilir.

export type ExamSeriesKind = 'total' | 'section' | 'leaf';

export interface ExamSeries {
  id: string;
  kind: ExamSeriesKind;
  label: string;
  color: string;
  max: number; // eksen tavanı için soru sayısı
  /** Denemede bu seri için veri var mı (yoksa grafikte nokta çizilmez). */
  has: (exam: Exam) => boolean;
  value: (exam: Exam) => number;
}

export function totalSeries(kind: ExamKind): ExamSeries {
  return {
    id: 'total',
    kind: 'total',
    label: 'Toplam net',
    color: '#3b7dff',
    max: kindCount(kind),
    has: () => true,
    value: (e) => totalNet(e),
  };
}

export function sectionSeries(section: ExamSection): ExamSeries {
  return {
    id: section.id,
    kind: 'section',
    label: section.name,
    color: section.color,
    max: sectionCount(section),
    has: (e) => hasSection(e, section),
    value: (e) => sectionNet(e, section),
  };
}

export function leafSeries(section: ExamSection, leaf: ExamLeaf): ExamSeries {
  return {
    id: leaf.id,
    kind: 'leaf',
    label: isFlat(section) ? section.name : `${section.short} · ${leaf.name}`,
    color: section.color,
    max: leaf.count,
    has: (e) => hasLeaf(e, leaf.id),
    value: (e) => leafNet(e, leaf.id),
  };
}

/** Seri seçicideki kimliği çözümler; bilinmeyen kimlikte toplama düşer. */
export function seriesById(kind: ExamKind, id: string): ExamSeries {
  if (id === 'total') return totalSeries(kind);
  for (const section of EXAM_SECTIONS[kind]) {
    if (section.id === id && !isFlat(section)) return sectionSeries(section);
    for (const leaf of section.leaves) {
      if (leaf.id === id) return leafSeries(section, leaf);
    }
  }
  return totalSeries(kind);
}

/** Bölüm bazlı seriler: "tüm dersler" görünümünde her biri ayrı çizgi. */
export function sectionSeriesList(kind: ExamKind): ExamSeries[] {
  return EXAM_SECTIONS[kind].map(sectionSeries);
}

// --- Toplu istatistikler ---

export interface SeriesStats {
  n: number; // veri girilmiş deneme sayısı
  avg: number;
  best: number;
  worst: number;
  last: number | null;
  correct: number;
  wrong: number;
  blank: number;
}

/** `exams` kronolojik (eskiden yeniye) sıralı gelmelidir. */
export function statsForLeaves(exams: Exam[], leaves: ExamLeaf[]): SeriesStats {
  let n = 0;
  let sum = 0;
  let best = -Infinity;
  let worst = Infinity;
  let last: number | null = null;
  let correct = 0;
  let wrong = 0;
  let blank = 0;
  for (const exam of exams) {
    if (!leaves.some((l) => hasLeaf(exam, l.id))) continue;
    let net = 0;
    for (const l of leaves) {
      const r = exam.results?.[l.id];
      if (!r) continue;
      net += netOf(r);
      correct += r.correct || 0;
      wrong += r.wrong || 0;
      blank += blankOf(r, l.count);
    }
    n++;
    sum += net;
    if (net > best) best = net;
    if (net < worst) worst = net;
    last = net;
  }
  return {
    n,
    avg: n > 0 ? sum / n : 0,
    best: n > 0 ? best : 0,
    worst: n > 0 ? worst : 0,
    last,
    correct,
    wrong,
    blank,
  };
}

export interface ExamSummary {
  count: number;
  avgNet: number;
  bestNet: number;
  lastNet: number | null;
  delta: number | null; // son deneme − bir önceki
  bestRank: number | null;
  lastRank: number | null;
  rankedCount: number;
}

/** `exams` kronolojik (eskiden yeniye) sıralı gelmelidir. */
export function summarize(exams: Exam[]): ExamSummary {
  if (exams.length === 0) {
    return {
      count: 0,
      avgNet: 0,
      bestNet: 0,
      lastNet: null,
      delta: null,
      bestRank: null,
      lastRank: null,
      rankedCount: 0,
    };
  }
  const nets = exams.map(totalNet);
  const sum = nets.reduce((a, b) => a + b, 0);
  const ranked = exams.filter((e) => typeof e.rank === 'number' && e.rank > 0);
  return {
    count: exams.length,
    avgNet: sum / exams.length,
    bestNet: Math.max(...nets),
    lastNet: nets[nets.length - 1],
    delta: nets.length > 1 ? nets[nets.length - 1] - nets[nets.length - 2] : null,
    bestRank: ranked.length > 0 ? Math.min(...ranked.map((e) => e.rank as number)) : null,
    lastRank: ranked.length > 0 ? (ranked[ranked.length - 1].rank as number) : null,
    rankedCount: ranked.length,
  };
}

/** Yer filtresi: boş seçim = hepsi. */
export function matchesPlaces(exam: Exam, places: ExamPlace[]): boolean {
  return places.length === 0 || places.includes(exam.place);
}

export function sortChronological(exams: Exam[]): Exam[] {
  return [...exams].sort(
    (a, b) => a.takenAt.toDate().getTime() - b.takenAt.toDate().getTime(),
  );
}

/** Kümede hangi yerler var (yer bazlı kartların sırası sabit kalsın diye). */
export function presentPlaces(exams: Exam[]): ExamPlace[] {
  const set = new Set(exams.map((e) => e.place));
  return EXAM_PLACES.filter((p) => set.has(p));
}

/**
 * Grafik ekseni için okunur tavan ve tikler (net ve sıralama için ortak).
 * Adım 1/2/2.5/5/10 ailesinden seçilir; negatif net de desteklenir.
 */
export function niceAxis(max: number, min = 0): { lo: number; hi: number; ticks: number[] } {
  const span = Math.max(1, max - Math.min(0, min));
  const rawStep = span / 4;
  const magnitude = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const candidates = [1, 2, 2.5, 5, 10].map((m) => m * magnitude);
  const step = candidates.find((c) => c >= rawStep) ?? candidates[candidates.length - 1];
  const hi = Math.ceil(max / step) * step;
  const lo = min < 0 ? Math.floor(min / step) * step : 0;
  const top = hi <= lo ? lo + step : hi;
  const ticks: number[] = [];
  for (let t = lo; t <= top + step / 1000; t += step) {
    ticks.push(Math.round(t * 1000) / 1000);
  }
  return { lo, hi: top, ticks };
}

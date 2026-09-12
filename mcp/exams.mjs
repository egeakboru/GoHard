// Deneme (TYT/AYT) şablonu, net hesabı ve istatistik senkronu.
//
// DİKKAT: `src/lib/exams.ts` içindeki kuralların kopyasıdır (bölümler, soru
// sayıları, net = D − Y/4, `examToSession`). Oradaki şablon ya da senkron
// kuralı değişirse burası da güncellenmeli. Buradaki kayıtlarda tarihler düz
// `Date`'tir.

export const EXAM_KINDS = ['tyt', 'ayt'];
export const EXAM_PLACES = ['school', 'course', 'home'];

export const EXAM_KIND_LABEL = { tyt: 'TYT', ayt: 'AYT' };
export const EXAM_PLACE_LABEL = { school: 'Okul', course: 'Dershane', home: 'Ev' };

export const EXAM_SECTIONS = {
  tyt: [
    { id: 'tyt-turkce', short: 'Türkçe', leaves: [{ id: 'tyt-turkce', count: 40 }] },
    {
      id: 'tyt-sosyal',
      short: 'Sosyal',
      leaves: [
        { id: 'tyt-sosyal-tarih', count: 5 },
        { id: 'tyt-sosyal-cografya', count: 5 },
        { id: 'tyt-sosyal-felsefe', count: 5 },
        { id: 'tyt-sosyal-din', count: 5 },
      ],
    },
    {
      id: 'tyt-matematik',
      short: 'Matematik',
      leaves: [
        { id: 'tyt-matematik-mat', count: 30 },
        { id: 'tyt-matematik-geo', count: 10 },
      ],
    },
    {
      id: 'tyt-fen',
      short: 'Fen',
      leaves: [
        { id: 'tyt-fen-fizik', count: 7 },
        { id: 'tyt-fen-kimya', count: 7 },
        { id: 'tyt-fen-biyoloji', count: 6 },
      ],
    },
  ],
  ayt: [
    {
      id: 'ayt-matematik',
      short: 'Matematik',
      leaves: [
        { id: 'ayt-matematik-mat', count: 30 },
        { id: 'ayt-matematik-geo', count: 10 },
      ],
    },
    { id: 'ayt-fizik', short: 'Fizik', leaves: [{ id: 'ayt-fizik', count: 14 }] },
    { id: 'ayt-kimya', short: 'Kimya', leaves: [{ id: 'ayt-kimya', count: 13 }] },
    { id: 'ayt-biyoloji', short: 'Biyoloji', leaves: [{ id: 'ayt-biyoloji', count: 13 }] },
  ],
};

/** Denemelerin istatistikte tek dilim olarak görünmesi için sanal ders. */
export const EXAM_SUBJECT_ID = '__exam__';
export const EXAM_SUBJECT_NAME = 'Deneme';

/** Resmi süreler (dakika); Deneme sayfasından eklenen denemede varsayılan. */
export const OFFICIAL_DURATION_MIN = { tyt: 165, ayt: 180 };

export const WRONG_PENALTY = 4;

export function kindCount(kind) {
  return (EXAM_SECTIONS[kind] ?? []).reduce(
    (n, s) => n + s.leaves.reduce((m, l) => m + l.count, 0),
    0,
  );
}

export function netOf(r) {
  if (!r) return 0;
  return (r.correct || 0) - (r.wrong || 0) / WRONG_PENALTY;
}

export function hasResults(exam) {
  return Object.keys(exam.results ?? {}).length > 0;
}

export function hasSection(exam, section) {
  return section.leaves.some((l) => exam.results?.[l.id] != null);
}

export function sectionNet(exam, section) {
  return section.leaves.reduce((n, l) => n + netOf(exam.results?.[l.id]), 0);
}

export function totalNet(exam) {
  return (EXAM_SECTIONS[exam.kind] ?? []).reduce((n, s) => n + sectionNet(exam, s), 0);
}

/** 32 → "32", 32.25 → "32,25". */
export function formatNet(n) {
  return (Math.round(n * 100) / 100).toLocaleString('tr-TR', { maximumFractionDigits: 2 });
}

/**
 * Senkronlu denemeyi istatistik kaydına çevirir (uygulamadaki `examToSession`).
 * Soru sayısı sonuç girilene kadar türün tamamıdır (TYT 120, AYT 80); sonuç
 * girilince yalnızca girilen derslerin soruları sayılır. Doğru oranı yalnızca
 * girilen sonuçlardan hesaplanır (`gradedCount`). Senkron öncesi denemeler
 * (`syncStats` yok) istatistiğe yansımaz.
 */
export function examToSession(exam) {
  if (!exam.syncStats || !exam.takenAt || !EXAM_SECTIONS[exam.kind]) return null;
  let graded = 0;
  let correct = 0;
  for (const section of EXAM_SECTIONS[exam.kind]) {
    for (const leaf of section.leaves) {
      const r = exam.results?.[leaf.id];
      if (!r) continue;
      graded += leaf.count;
      correct += r.correct || 0;
    }
  }
  const durationSec = exam.durationSec ?? OFFICIAL_DURATION_MIN[exam.kind] * 60;
  // Saati bilinmeyen deneme, manuel girişlerdeki gibi öğlen 12:00'de biter.
  const startedAt = exam.startedAt ?? new Date(exam.takenAt.getTime() - durationSec * 1000);
  const endedAt = exam.endedAt ?? new Date(startedAt.getTime() + durationSec * 1000);
  return {
    id: `exam:${exam.id}`,
    type: 'mock',
    entryMode: 'manual',
    subjectId: EXAM_SUBJECT_ID,
    sourceId: null,
    topicSourceId: null,
    startedAt,
    endedAt,
    durationSec,
    questionCount: graded > 0 ? graded : kindCount(exam.kind),
    correctCount: correct,
    gradedCount: graded,
    note: exam.name ?? null,
    tutorId: null,
    atSchool: false,
    lecturePlace: null,
    lessonCount: null,
    lectureGroupId: null,
    pauses: [],
    exam: { kind: exam.kind, place: exam.place, pending: graded === 0 },
  };
}

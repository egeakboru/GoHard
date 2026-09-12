// Oturum türü kuralları.
//
// DİKKAT: Bu dosya `src/types.ts` ve `src/lib/records.ts` içindeki kuralların
// birebir kopyasıdır. Tarayıcı kodu `firebase/firestore` Timestamp'ine, MCP
// sunucusu ise `firebase-admin/firestore` Timestamp'ine bağlı olduğu için ortak
// bir modül paylaşılamıyor. Oradaki kurallardan biri değişirse burası da
// güncellenmeli.

export const SESSION_TYPES = [
  'question',
  'topic',
  'questionTopic',
  'mock',
  'review',
  'private',
];

export const SESSION_TYPE_LABEL = {
  question: 'Soru Çözümü',
  topic: 'Konu Çalışma',
  questionTopic: 'Soru + Konu',
  mock: 'Deneme',
  review: 'Yanlış Kontrol',
  private: 'Ders Dinleme',
};

/** Türün soru/doğru sayısı taşıyıp taşımadığı. */
export function typeHasQuestions(t) {
  return t === 'question' || t === 'mock' || t === 'questionTopic';
}

/** "Soru + Konu" birleşik türü: hem soru hem konu kaynağı taşır. */
export function isQuestionTopic(t) {
  return t === 'questionTopic';
}

/**
 * Ders dinleme (eski adı Özel Ders; kayıtlarla uyum için iç anahtar hâlâ
 * 'private'): istatistikte ayrı gösterilir, rekorlara yarım sayılır.
 */
export function isPrivateLesson(t) {
  return t === 'private';
}

/** Ders dinlemenin yeri (opsiyonel). Hoca yalnızca özel derste seçilir. */
export const LECTURE_PLACE_LABEL = {
  course: 'Dershane',
  school: 'Okul',
  private: 'Özel ders',
};

/** İstatistikteki göster/gizle grupları; yeri seçilmemiş ders dinleme "other". */
export const LECTURE_BUCKETS = ['school', 'course', 'private', 'other'];

export const LECTURE_BUCKET_LABEL = {
  ...LECTURE_PLACE_LABEL,
  other: 'Yeri belirtilmemiş',
};

/**
 * Oturumun ders dinleme yeri. Yer alanı gelmeden önce "Özel Ders" olarak
 * kaydedilmiş oturumlarda hoca seçiliyse özel ders sayılır.
 */
export function lecturePlaceOf(s) {
  if (s.type !== 'private') return null;
  return s.lecturePlace ?? (s.tutorId ? 'private' : null);
}

export function lectureBucketOf(s) {
  if (s.type !== 'private') return null;
  return lecturePlaceOf(s) ?? 'other';
}

/**
 * Ders dinleme (okul, dershane, özel ders) rekorlara yarım sayılır. Okul ve
 * dershanede kayıtlı süre zaten yalnızca derste geçen süredir (teneffüs yok).
 */
export const LECTURE_RECORD_WEIGHT = 0.5;

/** Oturumun rekorlara sayılan süresi (saniye). */
export function recordSeconds(s) {
  const dur = s.durationSec || 0;
  return isPrivateLesson(s.type) ? dur * LECTURE_RECORD_WEIGHT : dur;
}

/** Okul/dershane varsayılan ders süreleri (dakika); uygulamada Yönet'ten değiştirilir. */
export const DEFAULT_STATS_SETTINGS = {
  schoolLessonMin: 40,
  courseLessonMin: 35,
};

/**
 * Okulda çözülen oturumlar `durationSec: 0` ile kaydedilir (bkz.
 * `src/pages/ManualEntry.tsx`), yani süreleri zaten hiçbir toplama girmez.
 * Burada ayrıca filtrelemeye gerek yok; soruları normal şekilde sayılır.
 */
export function isAtSchool(session) {
  return session.atSchool === true;
}

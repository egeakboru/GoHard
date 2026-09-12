import {
  isPrivateLesson,
  lectureBucketOf,
  lecturePlaceOf,
  typeHasQuestions,
  type LectureBucket,
  type Session,
} from '../types';
import { dateKey, daysAgo, startOfDay } from './time';

const MS_PER_DAY = 86_400_000;

/** Ders dinlemenin gizlenen yerlerini ayıklar (istatistikteki göster/gizle süzgeci). */
export function excludeLectures(sessions: Session[], hidden: LectureBucket[]): Session[] {
  if (hidden.length === 0) return sessions;
  const set = new Set(hidden);
  return sessions.filter((s) => {
    const bucket = lectureBucketOf(s);
    return !bucket || !set.has(bucket);
  });
}

/** Doğru oranına katılan soru sayısı: denemede yalnızca sonucu girilen sorular. */
function gradedOf(s: Session): number {
  return s.gradedCount ?? (s.questionCount || 0);
}

/**
 * Oturum sayısı. Okul/dershane günü ders ders ayrı kayıtlara bölünür; aynı
 * grubun parçaları tek oturum sayılır.
 */
export function countSessions(sessions: Session[]): number {
  const seen = new Set<string>();
  for (const s of sessions) seen.add(s.lectureGroupId ?? s.id);
  return seen.size;
}

export interface AggregateStats {
  totalSec: number;
  questionSec: number;
  topicSec: number;
  privateSec: number; // toplamın ders dinlemeye düşen kısmı (totalSec içinde)
  totalQuestions: number;
  totalCorrect: number;
  gradedQuestions: number; // doğru oranının paydası (sonucu girilmemiş deneme hariç)
  sessionCount: number;
  accuracy: number | null; // 0..1, null if no graded questions
  bySubject: Record<string, number>; // subjectId -> seconds
  privateBySubject: Record<string, number>; // subjectId -> ders dinleme saniyesi (bySubject içinde)
  questionsBySubject: Record<string, number>; // subjectId -> question count
  correctBySubject: Record<string, number>; // subjectId -> correct count
  gradedBySubject: Record<string, number>; // subjectId -> graded question count
}

export function aggregate(sessions: Session[]): AggregateStats {
  let totalSec = 0;
  let questionSec = 0;
  let topicSec = 0;
  let privateSec = 0;
  let totalQuestions = 0;
  let totalCorrect = 0;
  let gradedQuestions = 0;
  const bySubject: Record<string, number> = {};
  const privateBySubject: Record<string, number> = {};
  const questionsBySubject: Record<string, number> = {};
  const correctBySubject: Record<string, number> = {};
  const gradedBySubject: Record<string, number> = {};
  for (const s of sessions) {
    const dur = s.durationSec || 0;
    totalSec += dur;
    if (isPrivateLesson(s.type)) {
      privateSec += dur;
      privateBySubject[s.subjectId] = (privateBySubject[s.subjectId] || 0) + dur;
    }
    if (typeHasQuestions(s.type)) {
      questionSec += dur;
      const q = s.questionCount || 0;
      const c = s.correctCount || 0;
      const g = gradedOf(s);
      totalQuestions += q;
      totalCorrect += c;
      gradedQuestions += g;
      if (q > 0) {
        questionsBySubject[s.subjectId] = (questionsBySubject[s.subjectId] || 0) + q;
        correctBySubject[s.subjectId] = (correctBySubject[s.subjectId] || 0) + c;
        gradedBySubject[s.subjectId] = (gradedBySubject[s.subjectId] || 0) + g;
      }
    } else {
      topicSec += dur;
    }
    bySubject[s.subjectId] = (bySubject[s.subjectId] || 0) + dur;
  }
  return {
    totalSec,
    questionSec,
    topicSec,
    privateSec,
    totalQuestions,
    totalCorrect,
    gradedQuestions,
    sessionCount: countSessions(sessions),
    accuracy: gradedQuestions > 0 ? totalCorrect / gradedQuestions : null,
    bySubject,
    privateBySubject,
    questionsBySubject,
    correctBySubject,
    gradedBySubject,
  };
}

export interface StreakInfo {
  current: number; // bugünden (bugün çalışılmadıysa dünden) geriye ardışık gün
  longest: number; // tüm zamanların en uzun ardışık gün zinciri
}

// Yerel gün anahtarını (YYYY-MM-DD) mutlak gün indeksine çevirir.
// Yerel gece yarısının epoch'u tam gün katı olmayabilir (saat dilimi/DST);
// round bu sapmayı (< 12sa) emer.
function dayIndex(key: string): number {
  return Math.round(new Date(`${key}T00:00:00`).getTime() / MS_PER_DAY);
}

/**
 * Ardışık çalışma günü serilerini hesaplar. Filtresiz tüm oturumlar üzerinden
 * çağrılmalıdır; bugün henüz çalışılmamışsa mevcut seri kırılmış sayılmaz
 * (dünden geriye sayılır).
 */
export function computeStreaks(sessions: Session[], now: Date = new Date()): StreakInfo {
  const dayKeys = new Set<string>();
  for (const s of sessions) {
    dayKeys.add(dateKey(startOfDay(s.startedAt.toDate())));
  }
  if (dayKeys.size === 0) return { current: 0, longest: 0 };

  const indexes = [...dayKeys].map(dayIndex).sort((a, b) => a - b);
  const indexSet = new Set(indexes);

  let longest = 1;
  let run = 1;
  for (let i = 1; i < indexes.length; i++) {
    run = indexes[i] === indexes[i - 1] + 1 ? run + 1 : 1;
    if (run > longest) longest = run;
  }

  const todayIdx = dayIndex(dateKey(startOfDay(now)));
  let cursor = indexSet.has(todayIdx) ? todayIdx : todayIdx - 1;
  let current = 0;
  while (indexSet.has(cursor)) {
    current++;
    cursor--;
  }

  return { current, longest };
}

export interface DailyBucket {
  date: Date;
  key: string;
  totalSec: number;
  bySubject: Record<string, number>; // subjectId -> seconds
  privateSec: number; // totalSec'in ders dinlemeye düşen kısmı
  privateBySubject: Record<string, number>; // subjectId -> ders dinleme saniyesi (bySubject içinde)
  questionCount: number;
  correctCount: number;
  gradedCount: number; // doğru oranına katılan soru sayısı
  questionsBySubject: Record<string, number>; // subjectId -> question count
}

function emptyDailyBucket(d: Date): DailyBucket {
  return {
    date: d,
    key: dateKey(d),
    totalSec: 0,
    bySubject: {},
    privateSec: 0,
    privateBySubject: {},
    questionCount: 0,
    correctCount: 0,
    gradedCount: 0,
    questionsBySubject: {},
  };
}

function accumulateInto(b: DailyBucket, s: Session): void {
  const dur = s.durationSec || 0;
  b.totalSec += dur;
  b.bySubject[s.subjectId] = (b.bySubject[s.subjectId] || 0) + dur;
  if (isPrivateLesson(s.type)) {
    b.privateSec += dur;
    b.privateBySubject[s.subjectId] = (b.privateBySubject[s.subjectId] || 0) + dur;
  }
  if (typeHasQuestions(s.type)) {
    const q = s.questionCount || 0;
    const c = s.correctCount || 0;
    b.questionCount += q;
    b.correctCount += c;
    b.gradedCount += gradedOf(s);
    if (q > 0) {
      b.questionsBySubject[s.subjectId] = (b.questionsBySubject[s.subjectId] || 0) + q;
    }
  }
}

export function dailyBuckets(sessions: Session[], days: number): DailyBucket[] {
  const buckets: DailyBucket[] = [];
  for (let i = days - 1; i >= 0; i--) {
    buckets.push(emptyDailyBucket(daysAgo(i)));
  }
  const map = new Map(buckets.map((b) => [b.key, b]));
  for (const s of sessions) {
    const k = dateKey(startOfDay(s.startedAt.toDate()));
    const b = map.get(k);
    if (b) accumulateInto(b, s);
  }
  return buckets;
}

/**
 * Belirtilen tarih aralığındaki (inclusive) her gün için günlük bucket üretir.
 * `from` ve `to` herhangi bir saatte verilebilir; gün sınırına yuvarlanır.
 */
export function dailyBucketsBetween(sessions: Session[], from: Date, to: Date): DailyBucket[] {
  const start = startOfDay(from);
  const end = startOfDay(to);
  const dayCount =
    Math.max(0, Math.round((end.getTime() - start.getTime()) / MS_PER_DAY)) + 1;
  const buckets: DailyBucket[] = [];
  for (let i = 0; i < dayCount; i++) {
    buckets.push(emptyDailyBucket(new Date(start.getTime() + i * MS_PER_DAY)));
  }
  const map = new Map(buckets.map((b) => [b.key, b]));
  for (const s of sessions) {
    const k = dateKey(startOfDay(s.startedAt.toDate()));
    const b = map.get(k);
    if (b) accumulateInto(b, s);
  }
  return buckets;
}

export interface HourlyBucket {
  hour: number; // 0..23
  totalSec: number;
  bySubject: Record<string, number>; // subjectId -> seconds
  privateSec: number; // totalSec'in derse bölünen ders dinlemeye düşen kısmı
  privateBySubject: Record<string, number>; // subjectId -> ders dinleme saniyesi (bySubject içinde)
  // Okul ve dershane saat grafiğinde derse bölünmez; yerin kendi renginde tek dilimdir.
  placeSec: { school: number; course: number };
  // Sorular oturumun saat dilimlerine süreyle orantılı dağıtılır; kesirli olabilir.
  questionCount: number;
  questionsBySubject: Record<string, number>; // subjectId -> question count (kesirli)
}

/**
 * Saat dağılımında oturumun kapladığı aralığın kaçta kaçının sayılacağı. Normal
 * oturumda 1'dir. Okul/dershanede teneffüsler sayılmadığı için ders süresi
 * aralıktan kısadır; ders süresi aralığa orantılı yayılır.
 */
function durationScale(s: Session, startMs: number, endMs: number): number {
  const span = effectiveSecondsInRange(s, startMs, endMs);
  if (span <= 0) return 0;
  return Math.min(1, (s.durationSec || 0) / span);
}

/**
 * Bir oturumun süresini başlangıç-bitiş saatleri arasındaki
 * her saat dilimine dakika dakika dağıtır; ders bazlı ayrıştırır.
 * Soru sayıları da o saat dilimine düşen süreyle orantılı paylaştırılır.
 */
export function hourlyBuckets(sessions: Session[]): HourlyBucket[] {
  const buckets: HourlyBucket[] = Array.from({ length: 24 }, (_, i) => ({
    hour: i,
    totalSec: 0,
    bySubject: {},
    privateSec: 0,
    privateBySubject: {},
    placeSec: { school: 0, course: 0 },
    questionCount: 0,
    questionsBySubject: {},
  }));
  for (const s of sessions) {
    const startMs = s.startedAt.toDate().getTime();
    const endMs = s.endedAt.toDate().getTime();
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) continue;
    const scale = durationScale(s, startMs, endMs);
    if (scale <= 0) continue;
    const totalQ =
      typeHasQuestions(s.type) && (s.durationSec || 0) > 0 ? s.questionCount || 0 : 0;
    const priv = isPrivateLesson(s.type);
    const place = lecturePlaceOf(s);
    const placeKey = place === 'school' || place === 'course' ? place : null;
    let t = startMs;
    while (t < endMs) {
      const cur = new Date(t);
      const hour = cur.getHours();
      const next = new Date(cur);
      next.setHours(hour + 1, 0, 0, 0);
      const chunkEnd = Math.min(next.getTime(), endMs);
      const seconds = effectiveSecondsInRange(s, t, chunkEnd) * scale;
      if (seconds > 0) {
        const bucket = buckets[hour];
        bucket.totalSec += seconds;
        if (placeKey) {
          bucket.placeSec[placeKey] += seconds;
        } else {
          bucket.bySubject[s.subjectId] = (bucket.bySubject[s.subjectId] || 0) + seconds;
          if (priv) {
            bucket.privateSec += seconds;
            bucket.privateBySubject[s.subjectId] =
              (bucket.privateBySubject[s.subjectId] || 0) + seconds;
          }
        }
        if (totalQ > 0) {
          const q = (totalQ * seconds) / (s.durationSec || 1);
          bucket.questionCount += q;
          bucket.questionsBySubject[s.subjectId] =
            (bucket.questionsBySubject[s.subjectId] || 0) + q;
        }
      }
      t = chunkEnd;
    }
  }
  return buckets;
}

/**
 * Bir oturumun verilen [rangeStartMs, rangeEndMs) aralığına düşen,
 * mola pencerelerini hariç tutulmuş efektif çalışma süresini (saniye) döner.
 * Aralık oturum dışına düşerse 0 döner.
 */
export function effectiveSecondsInRange(
  session: Session,
  rangeStartMs: number,
  rangeEndMs: number,
): number {
  const startMs = session.startedAt.toDate().getTime();
  const endMs = session.endedAt.toDate().getTime();
  const a = Math.max(startMs, rangeStartMs);
  const b = Math.min(endMs, rangeEndMs);
  if (b <= a) return 0;
  let pauseInRange = 0;
  for (const p of session.pauses ?? []) {
    const pa = p.pausedAt.toMillis();
    const pb = p.resumedAt.toMillis();
    if (!Number.isFinite(pa) || !Number.isFinite(pb) || pb <= pa) continue;
    const ovStart = Math.max(a, pa);
    const ovEnd = Math.min(b, pb);
    if (ovEnd > ovStart) pauseInRange += ovEnd - ovStart;
  }
  return Math.max(0, Math.floor((b - a - pauseInRange) / 1000));
}

/** Verilen tarih anahtarına (yerel gün) ait oturumlar. */
export function sessionsOnDay(sessions: Session[], key: string): Session[] {
  return sessions.filter(
    (s) => dateKey(startOfDay(s.startedAt.toDate())) === key,
  );
}

/**
 * Belirtilen saat dilimini (0..23) hangi gün olduğuna bakmaksızın "süre payı > 0"
 * koşuluyla içeren oturumlar. Drilldown panel için.
 * `effectiveSec` alanı oturumun o saat dilimine düşen mola hariç payını verir.
 */
export interface HourSessionEntry {
  session: Session;
  effectiveSec: number;
}

export function sessionsInHour(sessions: Session[], hour: number): HourSessionEntry[] {
  const out: HourSessionEntry[] = [];
  for (const s of sessions) {
    const startMs = s.startedAt.toDate().getTime();
    const endMs = s.endedAt.toDate().getTime();
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) continue;
    // Oturum birden çok gün/saat içine düşebilir; her gün için o saat dilimini tara.
    let total = 0;
    let t = startMs;
    while (t < endMs) {
      const cur = new Date(t);
      const h = cur.getHours();
      const next = new Date(cur);
      next.setHours(h + 1, 0, 0, 0);
      const chunkEnd = Math.min(next.getTime(), endMs);
      if (h === hour) total += effectiveSecondsInRange(s, t, chunkEnd);
      t = chunkEnd;
    }
    total *= durationScale(s, startMs, endMs);
    if (total > 0) out.push({ session: s, effectiveSec: total });
  }
  return out.sort((a, b) => b.effectiveSec - a.effectiveSec);
}

export function filterByRange(sessions: Session[], from?: Date, to?: Date): Session[] {
  return sessions.filter((s) => {
    const t = s.startedAt.toDate().getTime();
    if (from && t < from.getTime()) return false;
    if (to && t > to.getTime()) return false;
    return true;
  });
}

import type { Session } from '../types';
import { dateKey, daysAgo, startOfDay } from './time';

const MS_PER_DAY = 86_400_000;

export interface AggregateStats {
  totalSec: number;
  questionSec: number;
  topicSec: number;
  totalQuestions: number;
  totalCorrect: number;
  sessionCount: number;
  accuracy: number | null; // 0..1, null if no questions
  bySubject: Record<string, number>; // subjectId -> seconds
}

export function aggregate(sessions: Session[]): AggregateStats {
  let totalSec = 0;
  let questionSec = 0;
  let topicSec = 0;
  let totalQuestions = 0;
  let totalCorrect = 0;
  const bySubject: Record<string, number> = {};
  for (const s of sessions) {
    const dur = s.durationSec || 0;
    totalSec += dur;
    if (s.type === 'question') {
      questionSec += dur;
      totalQuestions += s.questionCount || 0;
      totalCorrect += s.correctCount || 0;
    } else {
      topicSec += dur;
    }
    bySubject[s.subjectId] = (bySubject[s.subjectId] || 0) + dur;
  }
  return {
    totalSec,
    questionSec,
    topicSec,
    totalQuestions,
    totalCorrect,
    sessionCount: sessions.length,
    accuracy: totalQuestions > 0 ? totalCorrect / totalQuestions : null,
  bySubject,
  };
}

export interface DailyBucket {
  date: Date;
  key: string;
  totalSec: number;
  bySubject: Record<string, number>; // subjectId -> seconds
  questionCount: number;
  correctCount: number;
  questionsBySubject: Record<string, number>; // subjectId -> question count
}

function emptyDailyBucket(d: Date): DailyBucket {
  return {
    date: d,
    key: dateKey(d),
    totalSec: 0,
    bySubject: {},
    questionCount: 0,
    correctCount: 0,
    questionsBySubject: {},
  };
}

function accumulateInto(b: DailyBucket, s: Session): void {
  const dur = s.durationSec || 0;
  b.totalSec += dur;
  b.bySubject[s.subjectId] = (b.bySubject[s.subjectId] || 0) + dur;
  if (s.type === 'question') {
    const q = s.questionCount || 0;
    const c = s.correctCount || 0;
    b.questionCount += q;
    b.correctCount += c;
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
}

/**
 * Bir oturumun süresini başlangıç-bitiş saatleri arasındaki
 * her saat dilimine dakika dakika dağıtır; ders bazlı ayrıştırır.
 */
export function hourlyBuckets(sessions: Session[]): HourlyBucket[] {
  const buckets: HourlyBucket[] = Array.from({ length: 24 }, (_, i) => ({
    hour: i,
    totalSec: 0,
    bySubject: {},
  }));
  for (const s of sessions) {
    const startMs = s.startedAt.toDate().getTime();
    const endMs = s.endedAt.toDate().getTime();
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) continue;
    let t = startMs;
    while (t < endMs) {
      const cur = new Date(t);
      const hour = cur.getHours();
      const next = new Date(cur);
      next.setHours(hour + 1, 0, 0, 0);
      const chunkEnd = Math.min(next.getTime(), endMs);
      const seconds = Math.floor((chunkEnd - t) / 1000);
      buckets[hour].totalSec += seconds;
      buckets[hour].bySubject[s.subjectId] =
        (buckets[hour].bySubject[s.subjectId] || 0) + seconds;
      t = chunkEnd;
    }
  }
  return buckets;
}

export function filterByRange(sessions: Session[], from?: Date, to?: Date): Session[] {
  return sessions.filter((s) => {
    const t = s.startedAt.toDate().getTime();
    if (from && t < from.getTime()) return false;
    if (to && t > to.getTime()) return false;
    return true;
  });
}

import type { Activity, ActivityLog, Exam, Session, Workout } from '../types';
import { dateKey, startOfDay } from './time';

// Geçmiş: çalışma oturumları, denemeler, antrenmanlar ve spor/hobi kayıtları
// tek akışta. Her koleksiyon kendi şeklini korur; akış yalnızca "ne zaman" ve
// "hangi dünyadan" bilgisini ekler, satırı çizen taraf kaynağa göre dallanır.

export type HistoryKind = 'study' | 'exam' | 'sport' | 'hobby';

export const HISTORY_KINDS: HistoryKind[] = ['study', 'exam', 'sport', 'hobby'];

export const HISTORY_KIND_LABEL: Record<HistoryKind, string> = {
  study: 'Ders',
  exam: 'Deneme',
  sport: 'Spor',
  hobby: 'Hobi',
};

interface EntryBase {
  /** Koleksiyonlar arası kimlik çakışmasın diye kaynakla öneklenir. */
  key: string;
  at: Date;
}

export type HistoryEntry =
  | (EntryBase & { source: 'session'; kind: 'study'; session: Session })
  | (EntryBase & { source: 'exam'; kind: 'exam'; exam: Exam })
  | (EntryBase & { source: 'workout'; kind: 'sport'; workout: Workout })
  | (EntryBase & {
      source: 'activityLog';
      kind: 'sport' | 'hobby';
      log: ActivityLog;
      activity: Activity | null;
    });

export interface HistoryInput {
  sessions: Session[];
  exams: Exam[];
  workouts: Workout[];
  logs: ActivityLog[];
  activities: Activity[];
}

/** Dört koleksiyonu yeniden eskiye sıralı tek listeye çevirir. */
export function buildHistory({
  sessions,
  exams,
  workouts,
  logs,
  activities,
}: HistoryInput): HistoryEntry[] {
  const activityById = new Map(activities.map((a) => [a.id, a]));
  const out: HistoryEntry[] = [];
  for (const session of sessions) {
    out.push({
      source: 'session',
      kind: 'study',
      key: `session:${session.id}`,
      at: session.startedAt.toDate(),
      session,
    });
  }
  for (const exam of exams) {
    out.push({ source: 'exam', kind: 'exam', key: `exam:${exam.id}`, at: exam.takenAt.toDate(), exam });
  }
  for (const workout of workouts) {
    out.push({
      source: 'workout',
      kind: 'sport',
      key: `workout:${workout.id}`,
      at: workout.startedAt.toDate(),
      workout,
    });
  }
  for (const log of logs) {
    const activity = activityById.get(log.activityId) ?? null;
    out.push({
      source: 'activityLog',
      // Aktivitesi silinmiş kaydın kategorisi bilinmez; hobiye düşer.
      kind: activity?.category === 'sport' ? 'sport' : 'hobby',
      key: `activityLog:${log.id}`,
      at: log.startedAt.toDate(),
      log,
      activity,
    });
  }
  return out.sort((a, b) => b.at.getTime() - a.at.getTime());
}

/**
 * Kaydın güne kattığı süre. Okulda çözülen oturumun süresi çalışma toplamına
 * sayılmaz (istatistikteki kural); denemelerin süresi tutulmaz.
 */
export function entrySeconds(entry: HistoryEntry): number {
  switch (entry.source) {
    case 'session':
      return entry.session.atSchool ? 0 : entry.session.durationSec || 0;
    case 'workout':
      return entry.workout.durationSec || 0;
    case 'activityLog':
      return entry.log.durationSec || 0;
    case 'exam':
      return 0;
  }
}

export interface HistoryDay {
  key: string;
  date: Date;
  entries: HistoryEntry[];
  trackedSec: number;
}

/** Yeniden eskiye sıralı listeyi günlere böler. */
export function groupByDay(entries: HistoryEntry[]): HistoryDay[] {
  const days: HistoryDay[] = [];
  let current: HistoryDay | null = null;
  for (const entry of entries) {
    const key = dateKey(entry.at);
    if (!current || current.key !== key) {
      current = { key, date: startOfDay(entry.at), entries: [], trackedSec: 0 };
      days.push(current);
    }
    current.entries.push(entry);
    current.trackedSec += entrySeconds(entry);
  }
  return days;
}

/** Gün başlığı: "Bugün · 12 Eylül Cumartesi", "10 Eylül · Perşembe". */
export function dayHeading(
  date: Date,
  now = new Date(),
): { primary: string; secondary: string } {
  const diff = Math.round((startOfDay(now).getTime() - startOfDay(date).getTime()) / 86_400_000);
  const full = date.toLocaleDateString('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric',
  });
  const weekday = date.toLocaleDateString('tr-TR', { weekday: 'long' });
  if (diff === 0) return { primary: 'Bugün', secondary: `${full} ${weekday}` };
  if (diff === 1) return { primary: 'Dün', secondary: `${full} ${weekday}` };
  return { primary: full, secondary: weekday };
}

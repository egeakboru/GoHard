import { isPrivateLesson, typeHasQuestions, type Session } from '../types';
import { dateKey, startOfDay } from './time';
import { startOfWeek } from './calendar';

/**
 * Ders dinleme (okul, dershane, özel ders) rekorlara yarım sayılır: dinlemek
 * kendi başına çalışmakla bir değil ama hiç sayılmaması da haksızdı. Okul ve
 * dershanede kayıtlı süre zaten yalnızca derste geçen süredir (teneffüs yok).
 */
export const LECTURE_RECORD_WEIGHT = 0.5;

/** Oturumun rekorlara sayılan süresi (saniye). */
export function recordSeconds(s: Session): number {
  const dur = s.durationSec || 0;
  return isPrivateLesson(s.type) ? dur * LECTURE_RECORD_WEIGHT : dur;
}

// Tek bir günün rekoru: hangi gün, ne kadar.
export interface DayRecord {
  key: string; // YYYY-MM-DD
  date: Date;
  value: number; // çalışma için saniye, soru için adet
}

// Bir oturum kümesinin "en iyi günü" rekorları.
export interface BestDays {
  studyTime: DayRecord | null; // en çok çalışılan gün (saniye)
  questions: DayRecord | null; // en çok soru çözülen gün (adet)
}

// Takvim haftası ya da ayı rekoru: dönemin ilk günü + toplam.
export interface PeriodRecord {
  key: string; // dönemin ilk günü, YYYY-MM-DD
  start: Date;
  value: number;
}

export interface BestPeriods {
  studyTime: PeriodRecord | null;
  questions: PeriodRecord | null;
}

export interface SubjectRecords {
  subjectId: string;
  week: BestDays;
  month: BestDays;
  allTime: BestDays;
}

export interface RecordsSummary {
  week: BestDays; // bu hafta (Pazartesi başlı)
  month: BestDays; // bu takvim ayı
  allTime: BestDays;
  bestWeek: BestPeriods; // tüm zamanların en iyi haftası (Pazartesi–Pazar)
  bestMonth: BestPeriods; // tüm zamanların en iyi takvim ayı
  bySubject: SubjectRecords[]; // en az bir rekoru olan dersler
}

function dayFromKey(key: string): Date {
  return new Date(`${key}T00:00:00`);
}

function bestOf(map: Map<string, number>): DayRecord | null {
  let best: DayRecord | null = null;
  for (const [key, value] of map) {
    if (value <= 0) continue;
    if (!best || value > best.value) best = { key, date: dayFromKey(key), value };
  }
  return best;
}

// Verilen oturumlar için günlük zirve (en iyi gün) rekorlarını hesaplar.
export function bestDays(sessions: Session[]): BestDays {
  const timeByDay = new Map<string, number>();
  const qByDay = new Map<string, number>();
  for (const s of sessions) {
    const key = dateKey(startOfDay(s.startedAt.toDate()));
    timeByDay.set(key, (timeByDay.get(key) || 0) + recordSeconds(s));
    if (typeHasQuestions(s.type)) {
      qByDay.set(key, (qByDay.get(key) || 0) + (s.questionCount || 0));
    }
  }
  return { studyTime: bestOf(timeByDay), questions: bestOf(qByDay) };
}

type PeriodTotals = Map<string, { start: Date; value: number }>;

function bestPeriodOf(map: PeriodTotals): PeriodRecord | null {
  let best: PeriodRecord | null = null;
  for (const [key, { start, value }] of map) {
    if (value <= 0) continue;
    if (!best || value > best.value) best = { key, start, value };
  }
  return best;
}

/** Oturumları dönemlere (hafta ya da ay) toplayıp en iyi dönemi bulur. */
function bestPeriods(sessions: Session[], periodStart: (d: Date) => Date): BestPeriods {
  const time: PeriodTotals = new Map();
  const questions: PeriodTotals = new Map();
  const add = (map: PeriodTotals, start: Date, value: number) => {
    const key = dateKey(start);
    const cur = map.get(key);
    if (cur) cur.value += value;
    else map.set(key, { start, value });
  };
  for (const s of sessions) {
    const start = periodStart(s.startedAt.toDate());
    add(time, start, recordSeconds(s));
    if (typeHasQuestions(s.type)) add(questions, start, s.questionCount || 0);
  }
  return { studyTime: bestPeriodOf(time), questions: bestPeriodOf(questions) };
}

const monthStart = (d: Date) => new Date(d.getFullYear(), d.getMonth(), 1);

function inCurrentMonth(sessions: Session[], now: Date): Session[] {
  const y = now.getFullYear();
  const m = now.getMonth();
  return sessions.filter((s) => {
    const d = s.startedAt.toDate();
    return d.getFullYear() === y && d.getMonth() === m;
  });
}

function inCurrentWeek(sessions: Session[], now: Date): Session[] {
  const ws = startOfWeek(now).getTime();
  const we = ws + 7 * 86_400_000;
  return sessions.filter((s) => {
    const t = s.startedAt.toDate().getTime();
    return t >= ws && t < we;
  });
}

function hasAnyRecord(b: BestDays): boolean {
  return !!(b.studyTime || b.questions);
}

/** Tüm rekor özetini (genel + ders bazlı + en iyi hafta/ay) hesaplar. */
export function computeRecords(sessions: Session[], now: Date = new Date()): RecordsSummary {
  const weekSessions = inCurrentWeek(sessions, now);
  const monthSessions = inCurrentMonth(sessions, now);

  const bySubjectMap = new Map<string, Session[]>();
  for (const s of sessions) {
    const arr = bySubjectMap.get(s.subjectId);
    if (arr) arr.push(s);
    else bySubjectMap.set(s.subjectId, [s]);
  }

  const bySubject: SubjectRecords[] = [];
  for (const [subjectId, arr] of bySubjectMap) {
    const allTime = bestDays(arr);
    const month = bestDays(inCurrentMonth(arr, now));
    const week = bestDays(inCurrentWeek(arr, now));
    if (hasAnyRecord(allTime) || hasAnyRecord(month) || hasAnyRecord(week)) {
      bySubject.push({ subjectId, week, month, allTime });
    }
  }
  // En çok çalışılan derse göre sırala (yoksa soru rekoruna düş).
  bySubject.sort((a, b) => {
    const at = (b.allTime.studyTime?.value ?? 0) - (a.allTime.studyTime?.value ?? 0);
    if (at !== 0) return at;
    return (b.allTime.questions?.value ?? 0) - (a.allTime.questions?.value ?? 0);
  });

  return {
    week: bestDays(weekSessions),
    month: bestDays(monthSessions),
    allTime: bestDays(sessions),
    bestWeek: bestPeriods(sessions, startOfWeek),
    bestMonth: bestPeriods(sessions, monthStart),
    bySubject,
  };
}

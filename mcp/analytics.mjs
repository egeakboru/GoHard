// Oturum verisi üzerinde toplama ve rekor hesapları.
//
// `src/lib/stats.ts` ve `src/lib/records.ts` ile aynı kuralları uygular; oradaki
// mantık değişirse burası da gözden geçirilmeli. Farklı olarak buradaki
// fonksiyonlar Firestore Timestamp değil düz `Date` alan nesnelerle çalışır.

import {
  isPrivateLesson,
  lectureBucketOf,
  recordSeconds,
  typeHasQuestions,
} from './rules.mjs';
import { dateKey, startOfDay, startOfWeek, MS_PER_DAY } from './time.mjs';

/**
 * Oturum sayısı. Okul/dershane günü ders ders ayrı kayıtlara bölünür; aynı
 * grubun parçaları tek oturum sayılır.
 */
export function countSessions(sessions) {
  const seen = new Set();
  for (const s of sessions) seen.add(s.lectureGroupId ?? s.id);
  return seen.size;
}

/** Bir oturum kümesinin toplamları. */
export function aggregate(sessions) {
  const out = {
    totalSec: 0,
    privateSec: 0, // toplamın ders dinlemeye düşen kısmı
    questionSec: 0,
    topicSec: 0,
    totalQuestions: 0,
    totalCorrect: 0,
    gradedQuestions: 0, // doğru oranının paydası (sonucu girilmemiş deneme hariç)
    sessionCount: countSessions(sessions),
    schoolSessionCount: 0,
    examCount: 0,
    pendingExamCount: 0,
  };
  for (const s of sessions) {
    const dur = s.durationSec || 0;
    out.totalSec += dur;
    if (isPrivateLesson(s.type)) out.privateSec += dur;
    if (s.atSchool) out.schoolSessionCount++;
    if (s.exam) {
      out.examCount++;
      if (s.exam.pending) out.pendingExamCount++;
    }
    if (typeHasQuestions(s.type)) {
      const q = s.questionCount || 0;
      out.questionSec += dur;
      out.totalQuestions += q;
      out.totalCorrect += s.correctCount || 0;
      out.gradedQuestions += s.gradedCount ?? q;
    } else {
      out.topicSec += dur;
    }
  }
  out.accuracy =
    out.gradedQuestions > 0 ? out.totalCorrect / out.gradedQuestions : null;
  return out;
}

/**
 * Oturumları bir anahtara göre gruplar ve her grup için toplam üretir.
 * `keyFn` her oturum için bir grup anahtarı döner; null dönen oturum atlanır.
 */
export function groupBy(sessions, keyFn) {
  const groups = new Map();
  for (const s of sessions) {
    const k = keyFn(s);
    if (k == null) continue;
    const arr = groups.get(k);
    if (arr) arr.push(s);
    else groups.set(k, [s]);
  }
  const out = [];
  for (const [key, arr] of groups) {
    out.push({ key, sessions: arr, stats: aggregate(arr) });
  }
  return out;
}

export const groupKeys = {
  subject: (s) => s.subjectId,
  type: (s) => s.type,
  day: (s) => dateKey(startOfDay(s.startedAt)),
  week: (s) => dateKey(startOfWeek(s.startedAt)),
  month: (s) =>
    `${s.startedAt.getFullYear()}-${String(s.startedAt.getMonth() + 1).padStart(2, '0')}`,
  // Yalnızca ders dinleme: okul / dershane / özel ders / yeri belirtilmemiş.
  place: (s) => lectureBucketOf(s),
};

/** Yerel gün anahtarını mutlak gün indeksine çevirir (DST sapmasını yutar). */
function dayIndex(key) {
  return Math.round(new Date(`${key}T00:00:00`).getTime() / MS_PER_DAY);
}

/**
 * Ardışık çalışma günü serileri. Bugün henüz çalışılmamışsa mevcut seri
 * kırılmış sayılmaz — dünden geriye sayılır.
 */
export function computeStreaks(sessions, now = new Date()) {
  const keys = new Set(sessions.map((s) => dateKey(startOfDay(s.startedAt))));
  if (keys.size === 0) return { current: 0, longest: 0 };

  const indexes = [...keys].map(dayIndex).sort((a, b) => a - b);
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

// --- Saat dağılımı ---

/** Oturumun [a0, b0) aralığına düşen, molalar hariç süresi (saniye). */
function effectiveSecondsInRange(s, a0, b0) {
  const a = Math.max(s.startedAt.getTime(), a0);
  const b = Math.min(s.endedAt.getTime(), b0);
  if (b <= a) return 0;
  let pause = 0;
  for (const p of s.pauses ?? []) {
    const pa = p.pausedAt?.getTime();
    const pb = p.resumedAt?.getTime();
    if (!Number.isFinite(pa) || !Number.isFinite(pb) || pb <= pa) continue;
    const o1 = Math.max(a, pa);
    const o2 = Math.min(b, pb);
    if (o2 > o1) pause += o2 - o1;
  }
  return Math.max(0, Math.floor((b - a - pause) / 1000));
}

/**
 * Günün saatlerine göre dağılım (uygulamadaki saat grafiği). Oturum süresi
 * başlangıç-bitiş arasındaki saatlere dakika dakika dağıtılır; sorular o saate
 * düşen süreyle orantılı paylaştırılır. Okul/dershanede teneffüs sayılmadığı
 * için ders süresi aralıktan kısadır ve aralığa orantılı yayılır.
 */
export function hourlyDistribution(sessions) {
  const rows = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    totalSec: 0,
    lectureSec: 0,
    questions: 0,
  }));
  for (const s of sessions) {
    if (!s.startedAt || !s.endedAt) continue;
    const startMs = s.startedAt.getTime();
    const endMs = s.endedAt.getTime();
    if (!(endMs > startMs)) continue;
    const span = effectiveSecondsInRange(s, startMs, endMs);
    if (span <= 0) continue;
    const scale = Math.min(1, (s.durationSec || 0) / span);
    if (scale <= 0) continue;
    const totalQ = typeHasQuestions(s.type) ? s.questionCount || 0 : 0;
    const lecture = isPrivateLesson(s.type);
    let t = startMs;
    while (t < endMs) {
      const cur = new Date(t);
      const hour = cur.getHours();
      const next = new Date(cur);
      next.setHours(hour + 1, 0, 0, 0);
      const chunkEnd = Math.min(next.getTime(), endMs);
      const sec = effectiveSecondsInRange(s, t, chunkEnd) * scale;
      if (sec > 0) {
        rows[hour].totalSec += sec;
        if (lecture) rows[hour].lectureSec += sec;
        if (totalQ > 0) rows[hour].questions += (totalQ * sec) / s.durationSec;
      }
      t = chunkEnd;
    }
  }
  return rows;
}

// --- Rekorlar ---

function bestOf(map) {
  let best = null;
  for (const [key, value] of map) {
    if (value <= 0) continue;
    if (!best || value > best.value) best = { key, value };
  }
  return best;
}

/** Bir oturum kümesinin en iyi günü (süre ve soru ayrı ayrı). */
export function bestDays(sessions) {
  const timeByDay = new Map();
  const qByDay = new Map();
  for (const s of sessions) {
    const key = dateKey(startOfDay(s.startedAt));
    timeByDay.set(key, (timeByDay.get(key) || 0) + recordSeconds(s));
    if (typeHasQuestions(s.type)) {
      qByDay.set(key, (qByDay.get(key) || 0) + (s.questionCount || 0));
    }
  }
  return { studyTime: bestOf(timeByDay), questions: bestOf(qByDay) };
}

const monthStart = (d) => new Date(d.getFullYear(), d.getMonth(), 1);

/** Oturumları dönemlere (takvim haftası ya da ayı) toplayıp en iyi dönemi bulur. */
function bestPeriods(sessions, periodStart) {
  const time = new Map();
  const questions = new Map();
  const add = (map, start, value) => {
    const key = dateKey(start);
    map.set(key, (map.get(key) || 0) + value);
  };
  for (const s of sessions) {
    const start = periodStart(s.startedAt);
    add(time, start, recordSeconds(s));
    if (typeHasQuestions(s.type)) add(questions, start, s.questionCount || 0);
  }
  return { studyTime: bestOf(time), questions: bestOf(questions) };
}

function inCurrentWeek(sessions, now) {
  const ws = startOfWeek(now).getTime();
  const we = ws + 7 * MS_PER_DAY;
  return sessions.filter((s) => {
    const t = s.startedAt.getTime();
    return t >= ws && t < we;
  });
}

function inCurrentMonth(sessions, now) {
  const y = now.getFullYear();
  const m = now.getMonth();
  return sessions.filter(
    (s) => s.startedAt.getFullYear() === y && s.startedAt.getMonth() === m,
  );
}

/**
 * Rekor özeti: bu hafta / bu ay / tüm zamanların en iyi günü, tüm zamanların
 * en iyi haftası (Pazartesi–Pazar) ve ayı, ders bazlı zirveler. Ders dinleme
 * süresi yarım sayılır (bkz. `recordSeconds`).
 */
export function computeRecords(sessions, now = new Date()) {
  const bySubjectMap = new Map();
  for (const s of sessions) {
    const arr = bySubjectMap.get(s.subjectId);
    if (arr) arr.push(s);
    else bySubjectMap.set(s.subjectId, [s]);
  }
  const bySubject = [];
  for (const [subjectId, arr] of bySubjectMap) {
    const allTime = bestDays(arr);
    if (!allTime.studyTime && !allTime.questions) continue;
    bySubject.push({
      subjectId,
      allTime,
      month: bestDays(inCurrentMonth(arr, now)),
      week: bestDays(inCurrentWeek(arr, now)),
    });
  }
  bySubject.sort(
    (a, b) =>
      (b.allTime.studyTime?.value ?? 0) - (a.allTime.studyTime?.value ?? 0) ||
      (b.allTime.questions?.value ?? 0) - (a.allTime.questions?.value ?? 0),
  );
  return {
    week: bestDays(inCurrentWeek(sessions, now)),
    month: bestDays(inCurrentMonth(sessions, now)),
    allTime: bestDays(sessions),
    bestWeek: bestPeriods(sessions, startOfWeek),
    bestMonth: bestPeriods(sessions, monthStart),
    bySubject,
  };
}

/**
 * Haftalık hedef karşılaştırması. Hedef saati saniyeye çevirip o haftanın
 * gerçekleşen toplamıyla kıyaslar. Ders dinleme süresi hedefe sayılmaz.
 */
export function goalProgress(goals, weekSessions) {
  const stats = aggregate(weekSessions);
  const ownSec = stats.totalSec - stats.privateSec;
  const targetSec = (goals?.studyHours ?? 0) * 3600;
  const targetQ = goals?.questionCount ?? 0;
  return {
    stats,
    ownSec,
    targetSec,
    targetQ,
    timePct: targetSec > 0 ? (ownSec / targetSec) * 100 : null,
    questionPct: targetQ > 0 ? (stats.totalQuestions / targetQ) * 100 : null,
    timeRemainingSec: Math.max(0, targetSec - ownSec),
    questionsRemaining: Math.max(0, targetQ - stats.totalQuestions),
  };
}

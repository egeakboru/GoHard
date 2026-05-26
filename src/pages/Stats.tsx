import { useMemo, useState } from 'react';
import { useSessions } from '../hooks/useSessions';
import { useSubjects } from '../hooks/useSubjects';
import { useSources } from '../hooks/useSources';
import MultiSubjectSelect from '../components/MultiSubjectSelect';
import MultiSourceSelect from '../components/MultiSourceSelect';
import StatCard from '../components/StatCard';
import {
  aggregate,
  dailyBucketsBetween,
  hourlyBuckets,
  type DailyBucket,
  type HourlyBucket,
} from '../lib/stats';
import { daysAgo, dateKey, startOfDay } from '../lib/time';
import { formatHours } from '../lib/time';
import { buildSubjectColorMap, FALLBACK_COLOR } from '../lib/colors';
import type { Subject } from '../types';

type RangeMode = '7' | '30' | 'custom';

export default function Stats() {
  const { sessions, loading } = useSessions();
  const { subjects } = useSubjects();
  const { sources } = useSources();

  const [subjectIds, setSubjectIds] = useState<string[]>([]);
  const [sourceIds, setSourceIds] = useState<string[]>([]);
  const [rangeMode, setRangeMode] = useState<RangeMode>('7');
  const [customFrom, setCustomFrom] = useState<string>(() => dateKey(daysAgo(6)));
  const [customTo, setCustomTo] = useState<string>(() => dateKey(new Date()));

  // Efektif aralık: from/to (Date) ve gün sayısı
  const { fromDate, toDate, days, invalidCustom } = useMemo(() => {
    if (rangeMode === 'custom') {
      const f = customFrom ? new Date(`${customFrom}T00:00:00`) : null;
      const t = customTo ? new Date(`${customTo}T23:59:59`) : null;
      if (!f || !t || isNaN(f.getTime()) || isNaN(t.getTime()) || f.getTime() > t.getTime()) {
        // Geçersiz aralık → bugünkü tek gün
        const today = startOfDay(new Date());
        return { fromDate: today, toDate: new Date(), days: 1, invalidCustom: true };
      }
      const dayCount =
        Math.round((startOfDay(t).getTime() - startOfDay(f).getTime()) / 86_400_000) + 1;
      return { fromDate: f, toDate: t, days: dayCount, invalidCustom: false };
    }
    const r = rangeMode === '30' ? 30 : 7;
    return {
      fromDate: daysAgo(r - 1),
      toDate: new Date(),
      days: r,
      invalidCustom: false,
    };
  }, [rangeMode, customFrom, customTo]);

  const filtered = useMemo(() => {
    const subjSet = subjectIds.length > 0 ? new Set(subjectIds) : null;
    const srcSet = sourceIds.length > 0 ? new Set(sourceIds) : null;
    return sessions.filter((s) => {
      if (subjSet && !subjSet.has(s.subjectId)) return false;
      if (srcSet && (!s.sourceId || !srcSet.has(s.sourceId))) return false;
      return true;
    });
  }, [sessions, subjectIds, sourceIds]);

  const rangeFiltered = useMemo(() => {
    const fromTs = fromDate.getTime();
    const toTs = toDate.getTime();
    return filtered.filter((s) => {
      const t = s.startedAt.toDate().getTime();
      return t >= fromTs && t <= toTs;
    });
  }, [filtered, fromDate, toDate]);

  const agg = useMemo(() => aggregate(rangeFiltered), [rangeFiltered]);
  const buckets = useMemo(
    () => dailyBucketsBetween(rangeFiltered, fromDate, toDate),
    [rangeFiltered, fromDate, toDate],
  );
  const hours = useMemo(() => hourlyBuckets(rangeFiltered), [rangeFiltered]);
  const dailyMaxSec = Math.max(1, ...buckets.map((b) => b.totalSec));
  const hourlyMaxSec = Math.max(1, ...hours.map((h) => h.totalSec));
  const dailyAvgSec = days > 0 ? agg.totalSec / days : 0;
  const dailyMaxQuestions = Math.max(1, ...buckets.map((b) => b.questionCount));
  const dailyAvgQuestions = days > 0 ? agg.totalQuestions / days : 0;

  const colorMap = useMemo(() => buildSubjectColorMap(subjects), [subjects]);

  // Filtreli aralıkta görünen benzersiz ders ID'leri (legend için)
  const presentSubjectIds = useMemo(() => {
    const ids = new Set<string>();
    for (const s of rangeFiltered) ids.add(s.subjectId);
    // Subjects sırasına göre sırala
    return subjects.filter((s) => ids.has(s.id));
  }, [rangeFiltered, subjects]);

  // Stack render'ı için sıralı subjectId listesi (alt → üst)
  const stackOrder = useMemo(() => subjects.map((s) => s.id), [subjects]);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold mb-6 dark:text-slate-100">İstatistik</h1>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-3">
        <MultiSubjectSelect subjects={subjects} value={subjectIds} onChange={setSubjectIds} />
        <MultiSourceSelect
          sources={sources}
          value={sourceIds}
          onChange={setSourceIds}
          subjectIds={subjectIds}
        />
        <div className="flex gap-2">
          <RangeButton active={rangeMode === '7'} onClick={() => setRangeMode('7')}>
            7 gün
          </RangeButton>
          <RangeButton active={rangeMode === '30'} onClick={() => setRangeMode('30')}>
            30 gün
          </RangeButton>
          <RangeButton active={rangeMode === 'custom'} onClick={() => setRangeMode('custom')}>
            Özel
          </RangeButton>
        </div>
      </div>

      {rangeMode === 'custom' && (
        <div className="grid sm:grid-cols-2 gap-3 mb-6">
          <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
            <span className="shrink-0 w-12">Baş.</span>
            <input
              type="date"
              value={customFrom}
              max={customTo || undefined}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="flex-1 border border-slate-300 rounded-lg px-3 py-2 bg-white dark:bg-slate-800 dark:border-slate-600 dark:text-slate-100"
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
            <span className="shrink-0 w-12">Bitiş</span>
            <input
              type="date"
              value={customTo}
              min={customFrom || undefined}
              onChange={(e) => setCustomTo(e.target.value)}
              className="flex-1 border border-slate-300 rounded-lg px-3 py-2 bg-white dark:bg-slate-800 dark:border-slate-600 dark:text-slate-100"
            />
          </label>
          {invalidCustom ? (
            <p className="sm:col-span-2 text-xs text-amber-600 dark:text-amber-400">
              Geçerli bir aralık seç (başlangıç bitişten önce olmalı).
            </p>
          ) : (
            <p className="sm:col-span-2 text-xs text-slate-500 dark:text-slate-400">
              {days} günlük aralık
            </p>
          )}
        </div>
      )}
      {rangeMode !== 'custom' && <div className="mb-3" />}

      {loading ? (
        <p className="text-slate-500 dark:text-slate-400">Yükleniyor…</p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-4">
            <StatCard label="Toplam Süre" value={formatHours(agg.totalSec)} hint={`${agg.sessionCount} oturum`} />
            <StatCard label="Soru Çözüm Süresi" value={formatHours(agg.questionSec)} />
            <StatCard label="Konu Çalışma Süresi" value={formatHours(agg.topicSec)} />
          </div>
          <div className="grid grid-cols-3 gap-3 mb-8">
            <StatCard label="Toplam Soru" value={String(agg.totalQuestions)} />
            <StatCard label="Toplam Doğru" value={String(agg.totalCorrect)} />
            <StatCard
              label="Doğru Oranı"
              value={agg.accuracy === null ? '—' : `%${Math.round(agg.accuracy * 100)}`}
            />
          </div>

          {/* Ders bazlı toplam süre kartları */}
          {presentSubjectIds.length > 0 && (
            <div className="mb-6">
              <h2 className="text-sm font-semibold text-slate-700 mb-3 dark:text-slate-200">
                Ders bazında süre
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {presentSubjectIds.map((s) => (
                  <div
                    key={s.id}
                    className="bg-white border border-slate-200 rounded-xl p-3 flex items-center gap-3 dark:bg-slate-800 dark:border-slate-700"
                  >
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: colorMap[s.id] || FALLBACK_COLOR }}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate dark:text-slate-100">
                        {s.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {formatHours(agg.bySubject[s.id] || 0)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-6">
            <DailyChart
              buckets={buckets}
              maxSec={dailyMaxSec}
              days={days}
              colorMap={colorMap}
              stackOrder={stackOrder}
              presentSubjects={presentSubjectIds}
              avgSec={dailyAvgSec}
            />
            <DailyQuestionsChart
              buckets={buckets}
              maxCount={dailyMaxQuestions}
              days={days}
              colorMap={colorMap}
              stackOrder={stackOrder}
              presentSubjects={presentSubjectIds}
              avgCount={dailyAvgQuestions}
            />
            <HourlyChart
              buckets={hours}
              maxSec={hourlyMaxSec}
              colorMap={colorMap}
              stackOrder={stackOrder}
              presentSubjects={presentSubjectIds}
            />
          </div>
        </>
      )}
    </div>
  );
}

// ---- Yardımcılar ----

function RangeButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex-1 px-3 py-2 rounded-lg border text-sm transition ${
        active
          ? 'bg-brand-500 text-white border-brand-500'
          : 'bg-white border-slate-300 text-slate-700 dark:bg-slate-800 dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700'
      }`}
    >
      {children}
    </button>
  );
}

function fmtH(sec: number): string {
  if (sec <= 0) return '';
  return formatHours(sec);
}

/**
 * Grafik y-ekseni için "güzel" bir maks değer ve tam saate (veya 15dk'lık parçaya)
 * düşen tik konumları üretir. Tikler saniye cinsinden döner.
 */
/**
 * Tamsayı sayım eksenleri (örn. soru adedi) için "güzel" maks ve tikler üretir.
 */
function niceIntegerTicks(maxCount: number): { niceMax: number; ticks: number[] } {
  const m = Math.max(1, Math.ceil(maxCount));
  const steps = [1, 2, 5, 10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000, 5000, 10000];
  let step = steps[steps.length - 1];
  for (const s of steps) {
    if (m <= s * 5) {
      step = s;
      break;
    }
  }
  const niceMax = Math.max(step, Math.ceil(m / step) * step);
  const ticks: number[] = [];
  for (let t = 0; t <= niceMax; t += step) ticks.push(t);
  return { niceMax, ticks };
}

function niceTicks(maxSec: number): { niceMaxSec: number; ticks: number[] } {
  const h = Math.max(0, maxSec) / 3600;
  // [maks saat, tik adımı (saat)]
  const presets: Array<[number, number]> = [
    [1, 0.25], // ≤ 1 sa  → her 15 dk
    [2, 1], // ≤ 2 sa  → 0, 1, 2 sa
    [3, 1],
    [4, 1],
    [6, 2],
    [8, 2],
    [12, 3],
    [16, 4],
    [24, 6],
  ];
  let chosen = presets[presets.length - 1];
  for (const p of presets) {
    if (h <= p[0]) {
      chosen = p;
      break;
    }
  }
  const [maxH, stepH] = chosen;
  const niceMaxSec = maxH * 3600;
  const ticks: number[] = [];
  for (let t = 0; t <= maxH + 1e-9; t += stepH) ticks.push(Math.round(t * 3600));
  return { niceMaxSec, ticks };
}

function SubjectLegend({
  subjects,
  colorMap,
}: {
  subjects: Subject[];
  colorMap: Record<string, string>;
}) {
  if (subjects.length === 0) return null;
  return (
    <div className="flex items-center gap-x-4 gap-y-2 flex-wrap text-xs text-slate-600 dark:text-slate-300">
      {subjects.map((s) => (
        <span key={s.id} className="flex items-center gap-1.5">
          <span
            className="inline-block w-3 h-3 rounded-sm"
            style={{ backgroundColor: colorMap[s.id] || FALLBACK_COLOR }}
          />
          {s.name}
        </span>
      ))}
    </div>
  );
}

// ---- Günlük (ders bazlı stacked) bar chart ----

function DailyChart({
  buckets,
  maxSec,
  days,
  colorMap,
  stackOrder,
  presentSubjects,
  avgSec,
}: {
  buckets: DailyBucket[];
  maxSec: number;
  days: number;
  colorMap: Record<string, string>;
  stackOrder: string[];
  presentSubjects: Subject[];
  avgSec: number;
}) {
  const { niceMaxSec, ticks } = niceTicks(maxSec);
  const avgPct = niceMaxSec > 0 ? (avgSec / niceMaxSec) * 100 : 0;
  const fmtDayLabel = (d: Date) =>
    d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });

  // X ekseni etiketi sıklığı: en fazla ~10 etiket görünsün
  const labelEvery = Math.max(1, Math.ceil(days / 10));
  const title =
    days === 7
      ? 'Günlük çalışma — son 7 gün'
      : days === 30
        ? 'Günlük çalışma — son 30 gün'
        : `Günlük çalışma — ${days} günlük aralık`;
  const yLines = ticks.map((sec) => ({
    pct: sec / niceMaxSec,
    sec,
  }));

  return (
    <section className="bg-white border border-slate-200 rounded-2xl px-4 sm:px-6 pt-5 sm:pt-6 pb-4 sm:pb-6 dark:bg-slate-800 dark:border-slate-700">
      <div className="flex items-start justify-between mb-6 flex-wrap gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</h2>
          {avgSec > 0 && (
            <p className="text-xs text-slate-500 mt-0.5 dark:text-slate-400">
              Ortalama: {formatHours(avgSec)} / gün
            </p>
          )}
        </div>
        <SubjectLegend subjects={presentSubjects} colorMap={colorMap} />
      </div>

      <div className="flex gap-2">
        <div className="relative h-56 w-12 shrink-0">
          {yLines.map((y) =>
            y.sec === 0 ? null : (
              <span
                key={y.sec}
                className="absolute right-1 text-[10px] text-slate-400 -translate-y-1/2 tabular-nums dark:text-slate-500"
                style={{ bottom: `${y.pct * 100}%` }}
              >
                {fmtH(y.sec)}
              </span>
            ),
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="relative h-56">
            {yLines.map((y) => (
              <div
                key={y.sec}
                className="absolute left-0 right-0 border-t border-slate-100 dark:border-slate-700"
                style={{ bottom: `${y.pct * 100}%` }}
              />
            ))}

            <div className="absolute inset-0 flex items-end gap-1">
              {buckets.map((b) => {
                const totalPct = (b.totalSec / niceMaxSec) * 100;
                const titleParts: string[] = [
                  b.date.toLocaleDateString('tr-TR', {
                    weekday: 'short',
                    day: '2-digit',
                    month: 'short',
                  }),
                ];
                if (b.totalSec === 0) titleParts.push('—');
                else {
                  for (const sid of stackOrder) {
                    const sec = b.bySubject[sid] || 0;
                    if (sec > 0) {
                      const subj = presentSubjects.find((x) => x.id === sid);
                      titleParts.push(`${subj?.name ?? '—'}: ${fmtH(sec)}`);
                    }
                  }
                }
                return (
                  <div
                    key={b.key}
                    className="flex-1 h-full flex flex-col-reverse relative group"
                    title={titleParts.join(' · ')}
                  >
                    {b.totalSec === 0 ? (
                      <div
                        className="w-full rounded-t bg-slate-100 dark:bg-slate-700"
                        style={{ height: '4px' }}
                      />
                    ) : (
                      stackOrder.map((sid, i) => {
                        const sec = b.bySubject[sid] || 0;
                        if (sec === 0) return null;
                        const pct = (sec / niceMaxSec) * 100;
                        const isTopMost = stackOrder
                          .slice(i + 1)
                          .every((later) => (b.bySubject[later] || 0) === 0);
                        return (
                          <div
                            key={sid}
                            className={`w-full transition-all ${isTopMost ? 'rounded-t' : ''}`}
                            style={{
                              backgroundColor: colorMap[sid] || FALLBACK_COLOR,
                              height: `${Math.max(pct, 1.2)}%`,
                            }}
                          />
                        );
                      })
                    )}
                    {b.totalSec > 0 && (
                      <span
                        className="absolute left-1/2 -translate-x-1/2 text-[10px] font-medium text-slate-700 opacity-0 group-hover:opacity-100 transition pointer-events-none whitespace-nowrap dark:text-slate-200"
                        style={{ bottom: `calc(${Math.max(totalPct, 2)}% + 4px)` }}
                      >
                        {fmtH(b.totalSec)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {avgSec > 0 && avgPct <= 100 && (
              <div
                className="absolute left-0 right-0 border-t border-dashed border-slate-400 pointer-events-none dark:border-slate-500"
                style={{ bottom: `${avgPct}%` }}
                aria-label={`Ortalama: ${formatHours(avgSec)} / gün`}
              />
            )}
          </div>

          <div className="flex gap-1 mt-2">
            {buckets.map((b, i) => (
              <div key={b.key} className="flex-1 text-center">
                {i % labelEvery === 0 || i === buckets.length - 1 ? (
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    {fmtDayLabel(b.date)}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ---- Günlük çözülen soru (ders bazlı stacked) bar chart ----

function DailyQuestionsChart({
  buckets,
  maxCount,
  days,
  colorMap,
  stackOrder,
  presentSubjects,
  avgCount,
}: {
  buckets: DailyBucket[];
  maxCount: number;
  days: number;
  colorMap: Record<string, string>;
  stackOrder: string[];
  presentSubjects: Subject[];
  avgCount: number;
}) {
  const { niceMax, ticks } = niceIntegerTicks(maxCount);
  const avgPct = niceMax > 0 ? (avgCount / niceMax) * 100 : 0;
  const fmtDayLabel = (d: Date) =>
    d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });
  const labelEvery = Math.max(1, Math.ceil(days / 10));
  const title =
    days === 7
      ? 'Günlük çözülen soru — son 7 gün'
      : days === 30
        ? 'Günlük çözülen soru — son 30 gün'
        : `Günlük çözülen soru — ${days} günlük aralık`;
  const yLines = ticks.map((v) => ({ pct: v / niceMax, value: v }));
  const fmtAvg = (n: number) => {
    if (n <= 0) return '0 soru';
    const rounded = n >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
    return `${rounded} soru`;
  };

  return (
    <section className="bg-white border border-slate-200 rounded-2xl px-4 sm:px-6 pt-5 sm:pt-6 pb-4 sm:pb-6 dark:bg-slate-800 dark:border-slate-700">
      <div className="flex items-start justify-between mb-6 flex-wrap gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">{title}</h2>
          {avgCount > 0 && (
            <p className="text-xs text-slate-500 mt-0.5 dark:text-slate-400">
              Ortalama: {fmtAvg(avgCount)} / gün
            </p>
          )}
        </div>
        <SubjectLegend subjects={presentSubjects} colorMap={colorMap} />
      </div>

      <div className="flex gap-2">
        <div className="relative h-56 w-12 shrink-0">
          {yLines.map((y) =>
            y.value === 0 ? null : (
              <span
                key={y.value}
                className="absolute right-1 text-[10px] text-slate-400 -translate-y-1/2 tabular-nums dark:text-slate-500"
                style={{ bottom: `${y.pct * 100}%` }}
              >
                {y.value}
              </span>
            ),
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="relative h-56">
            {yLines.map((y) => (
              <div
                key={y.value}
                className="absolute left-0 right-0 border-t border-slate-100 dark:border-slate-700"
                style={{ bottom: `${y.pct * 100}%` }}
              />
            ))}

            <div className="absolute inset-0 flex items-end gap-1">
              {buckets.map((b) => {
                const totalPct = (b.questionCount / niceMax) * 100;
                const titleParts: string[] = [
                  b.date.toLocaleDateString('tr-TR', {
                    weekday: 'short',
                    day: '2-digit',
                    month: 'short',
                  }),
                ];
                if (b.questionCount === 0) titleParts.push('—');
                else {
                  titleParts.push(`Toplam: ${b.questionCount} soru`);
                  if (b.correctCount > 0) {
                    titleParts.push(`${b.correctCount} doğru`);
                  }
                  for (const sid of stackOrder) {
                    const n = b.questionsBySubject[sid] || 0;
                    if (n > 0) {
                      const subj = presentSubjects.find((x) => x.id === sid);
                      titleParts.push(`${subj?.name ?? '—'}: ${n}`);
                    }
                  }
                }
                return (
                  <div
                    key={b.key}
                    className="flex-1 h-full flex flex-col-reverse relative group"
                    title={titleParts.join(' · ')}
                  >
                    {b.questionCount === 0 ? (
                      <div
                        className="w-full rounded-t bg-slate-100 dark:bg-slate-700"
                        style={{ height: '4px' }}
                      />
                    ) : (
                      stackOrder.map((sid, i) => {
                        const n = b.questionsBySubject[sid] || 0;
                        if (n === 0) return null;
                        const pct = (n / niceMax) * 100;
                        const isTopMost = stackOrder
                          .slice(i + 1)
                          .every((later) => (b.questionsBySubject[later] || 0) === 0);
                        return (
                          <div
                            key={sid}
                            className={`w-full transition-all ${isTopMost ? 'rounded-t' : ''}`}
                            style={{
                              backgroundColor: colorMap[sid] || FALLBACK_COLOR,
                              height: `${Math.max(pct, 1.2)}%`,
                            }}
                          />
                        );
                      })
                    )}
                    {b.questionCount > 0 && (
                      <span
                        className="absolute left-1/2 -translate-x-1/2 text-[10px] font-medium text-slate-700 opacity-0 group-hover:opacity-100 transition pointer-events-none whitespace-nowrap dark:text-slate-200"
                        style={{ bottom: `calc(${Math.max(totalPct, 2)}% + 4px)` }}
                      >
                        {b.questionCount}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {avgCount > 0 && avgPct <= 100 && (
              <div
                className="absolute left-0 right-0 border-t border-dashed border-slate-400 pointer-events-none dark:border-slate-500"
                style={{ bottom: `${avgPct}%` }}
                aria-label={`Ortalama: ${fmtAvg(avgCount)} / gün`}
              />
            )}
          </div>

          <div className="flex gap-1 mt-2">
            {buckets.map((b, i) => (
              <div key={b.key} className="flex-1 text-center">
                {i % labelEvery === 0 || i === buckets.length - 1 ? (
                  <span className="text-[10px] text-slate-500 dark:text-slate-400">
                    {fmtDayLabel(b.date)}
                  </span>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

// ---- Saat (0-23) bazlı çalışma yoğunluğu, ders bazlı stacked ----

function HourlyChart({
  buckets,
  maxSec,
  colorMap,
  stackOrder,
  presentSubjects,
}: {
  buckets: HourlyBucket[];
  maxSec: number;
  colorMap: Record<string, string>;
  stackOrder: string[];
  presentSubjects: Subject[];
}) {
  const { niceMaxSec, ticks } = niceTicks(maxSec);
  const yLines = ticks.map((sec) => ({ pct: sec / niceMaxSec, sec }));

  return (
    <section className="bg-white border border-slate-200 rounded-2xl px-4 sm:px-6 pt-5 sm:pt-6 pb-4 sm:pb-6 dark:bg-slate-800 dark:border-slate-700">
      <div className="flex items-center justify-between mb-1 flex-wrap gap-2">
        <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          Saate göre çalışma
        </h2>
        <SubjectLegend subjects={presentSubjects} colorMap={colorMap} />
      </div>
      <p className="text-xs text-slate-500 mb-6 dark:text-slate-400">
        Hangi saatlerde çalıştığını gösterir (oturumlar dakika dakika ilgili saatlere dağıtılır).
      </p>

      <div className="flex gap-2">
        <div className="relative h-48 w-12 shrink-0">
          {yLines.map((y) =>
            y.sec === 0 ? null : (
              <span
                key={y.sec}
                className="absolute right-1 text-[10px] text-slate-400 -translate-y-1/2 tabular-nums dark:text-slate-500"
                style={{ bottom: `${y.pct * 100}%` }}
              >
                {fmtH(y.sec)}
              </span>
            ),
          )}
        </div>

        <div className="flex-1 min-w-0">
          <div className="relative h-48">
            {yLines.map((y) => (
              <div
                key={y.sec}
                className="absolute left-0 right-0 border-t border-slate-100 dark:border-slate-700"
                style={{ bottom: `${y.pct * 100}%` }}
              />
            ))}
            <div className="absolute inset-0 flex items-end gap-[2px]">
              {buckets.map((b) => {
                const titleParts: string[] = [`${String(b.hour).padStart(2, '0')}:00`];
                if (b.totalSec === 0) titleParts.push('—');
                else {
                  for (const sid of stackOrder) {
                    const sec = b.bySubject[sid] || 0;
                    if (sec > 0) {
                      const subj = presentSubjects.find((x) => x.id === sid);
                      titleParts.push(`${subj?.name ?? '—'}: ${fmtH(sec)}`);
                    }
                  }
                }
                return (
                  <div
                    key={b.hour}
                    className="flex-1 h-full flex flex-col-reverse group"
                    title={titleParts.join(' · ')}
                  >
                    {b.totalSec === 0 ? (
                      <div
                        className="w-full rounded-t bg-slate-100 dark:bg-slate-700"
                        style={{ height: '4px' }}
                      />
                    ) : (
                      stackOrder.map((sid, i) => {
                        const sec = b.bySubject[sid] || 0;
                        if (sec === 0) return null;
                        const pct = (sec / niceMaxSec) * 100;
                        const isTopMost = stackOrder
                          .slice(i + 1)
                          .every((later) => (b.bySubject[later] || 0) === 0);
                        return (
                          <div
                            key={sid}
                            className={`w-full ${isTopMost ? 'rounded-t' : ''}`}
                            style={{
                              backgroundColor: colorMap[sid] || FALLBACK_COLOR,
                              height: `${Math.max(pct, 1.2)}%`,
                            }}
                          />
                        );
                      })
                    )}
                  </div>
                );
              })}
            </div>
          </div>
          {/* Saat etiketleri: mobilde her 3 saatte bir, sm+ hepsi */}
          <div className="flex gap-[2px] mt-2">
            {buckets.map((b) => (
              <div key={b.hour} className="flex-1 text-center">
                <span
                  className={`text-[9px] sm:text-[10px] text-slate-500 tabular-nums dark:text-slate-400 ${
                    b.hour % 3 === 0 ? '' : 'hidden sm:inline'
                  }`}
                >
                  {String(b.hour).padStart(2, '0')}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

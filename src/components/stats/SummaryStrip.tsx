import { formatHours } from '../../lib/time';
import type { AggregateStats, StreakInfo } from '../../lib/stats';

interface Props {
  agg: AggregateStats;
  streak: StreakInfo;
}

// Sayfanın hero'su: marka gradyanlı tek kart. Solda büyük Toplam Süre + seri
// rozeti, sağda (mobilde altta) kompakt metrik ızgarası. Işık/koyu temada aynı
// gradyan — beyaz metin her ikisinde de okunur.
export default function SummaryStrip({ agg, streak }: Props) {
  const metrics = [
    { label: 'Soru Süresi', value: formatHours(agg.questionSec) },
    { label: 'Konu Süresi', value: formatHours(agg.topicSec) },
    { label: 'Toplam Soru', value: agg.totalQuestions.toLocaleString('tr-TR') },
    { label: 'Doğru', value: agg.totalCorrect.toLocaleString('tr-TR') },
    {
      label: 'Doğru Oranı',
      value: agg.accuracy === null ? '—' : `%${Math.round(agg.accuracy * 100)}`,
    },
  ];

  return (
    <section className="relative overflow-hidden rounded-2xl p-5 sm:p-6 text-white bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg shadow-brand-600/25 dark:shadow-none">
      {/* Dekoratif ışık halkaları */}
      <div className="pointer-events-none absolute -top-16 -right-16 w-56 h-56 rounded-full bg-white/10" />
      <div className="pointer-events-none absolute -bottom-24 -left-10 w-64 h-64 rounded-full bg-white/5" />

      <div className="relative flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-8">
        <div className="shrink-0">
          <div className="text-xs uppercase tracking-wide text-white/70">Toplam Süre</div>
          <div className="text-4xl font-bold mt-1 tabular-nums">
            {formatHours(agg.totalSec)}
          </div>
          <div className="flex items-center gap-2 mt-2 text-xs text-white/70">
            <span>{agg.sessionCount} oturum</span>
            {streak.current > 0 && (
              <span
                title={`En uzun seri: ${streak.longest} gün`}
                className="inline-flex items-center gap-1 rounded-full bg-white/15 border border-white/25 px-2 py-0.5 font-medium text-white"
              >
                🔥 {streak.current} gün seri
                {streak.longest > streak.current && (
                  <span className="font-normal text-white/70">· rekor {streak.longest}</span>
                )}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-5 gap-x-4 gap-y-3 sm:flex-1 sm:border-l sm:border-white/20 sm:pl-8">
          {metrics.map((m) => (
            <div key={m.label} className="min-w-0">
              <div className="text-[11px] uppercase tracking-wide truncate text-white/60">
                {m.label}
              </div>
              <div className="text-lg font-semibold mt-0.5 tabular-nums">{m.value}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

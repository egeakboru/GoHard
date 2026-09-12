import { formatNet, formatRank, type ExamSummary as Summary } from '../../lib/exams';
import { EXAM_KIND_LABEL, type ExamKind } from '../../types';

interface Props {
  summary: Summary;
  kind: ExamKind;
}

// İstatistik sayfasındaki hero şeridin deneme karşılığı: solda ortalama net,
// sağda en iyi/son net ve (varsa) sıralama.
export default function ExamSummary({ summary, kind }: Props) {
  const delta = summary.delta;
  const metrics = [
    { label: 'En yüksek net', value: formatNet(summary.bestNet) },
    {
      label: 'Son deneme',
      value: summary.lastNet != null ? formatNet(summary.lastNet) : '—',
    },
    {
      label: 'En iyi sıralama',
      value: summary.bestRank != null ? formatRank(summary.bestRank) : '—',
    },
    {
      label: 'Son sıralama',
      value: summary.lastRank != null ? formatRank(summary.lastRank) : '—',
    },
  ];

  return (
    <section className="relative overflow-hidden rounded-2xl p-5 sm:p-6 text-white bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg shadow-brand-600/25 dark:shadow-none">
      <div className="pointer-events-none absolute -top-16 -right-16 w-56 h-56 rounded-full bg-white/10" />
      <div className="pointer-events-none absolute -bottom-24 -left-10 w-64 h-64 rounded-full bg-white/5" />

      <div className="relative flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-8">
        <div className="shrink-0">
          <div className="text-xs uppercase tracking-wide text-white/70">
            {EXAM_KIND_LABEL[kind]} ortalama net
          </div>
          <div className="text-4xl font-bold mt-1 tabular-nums">
            {formatNet(summary.avgNet)}
          </div>
          <div className="flex items-center gap-2 mt-2 text-xs text-white/70">
            <span>{summary.count} deneme</span>
            {delta != null && delta !== 0 && (
              <span
                title="Son denemenin bir öncekine göre farkı"
                className="inline-flex items-center gap-1 rounded-full bg-white/15 border border-white/25 px-2 py-0.5 font-medium text-white"
              >
                {delta > 0 ? '▲' : '▼'} {formatNet(Math.abs(delta))} net
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 sm:flex-1 sm:border-l sm:border-white/20 sm:pl-8">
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

import { useState } from 'react';
import { formatHours } from '../../lib/time';
import { FALLBACK_COLOR, stripedFill } from '../../lib/colors';
import MetricToggle, { type BreakdownMetric } from './MetricToggle';
import type { AggregateStats } from '../../lib/stats';
import type { Subject } from '../../types';

interface Props {
  subjects: Subject[]; // aralıkta oturumu olan dersler
  agg: AggregateStats;
  colorMap: Record<string, string>;
}

// Ders bazında dağılım: tek kartta oransal yatay barlar. "Süre / Soru"
// geçişiyle aynı konsept iki metrikte de çalışır — bar genişliği en yüksek
// derse göre, sağda değer + toplam payı, soru çözülen derslerde doğruluk chip'i.
export default function SubjectBreakdown({ subjects, agg, colorMap }: Props) {
  const [metric, setMetric] = useState<BreakdownMetric>('time');

  const rows = subjects
    .map((s) => ({
      subject: s,
      sec: agg.bySubject[s.id] || 0,
      privateSec: agg.privateBySubject[s.id] || 0,
      questions: agg.questionsBySubject[s.id] || 0,
      correct: agg.correctBySubject[s.id] || 0,
      graded: agg.gradedBySubject[s.id] || 0,
    }))
    .filter((r) => (metric === 'time' ? r.sec > 0 : r.questions > 0))
    .sort((a, b) => (metric === 'time' ? b.sec - a.sec : b.questions - a.questions));

  const maxValue = Math.max(1, ...rows.map((r) => (metric === 'time' ? r.sec : r.questions)));
  const totalValue = Math.max(1, metric === 'time' ? agg.totalSec : agg.totalQuestions);
  // Ders dinlemede soru yok → taralı ayrım yalnızca süre metriğinde görünür.
  const showPrivateLegend = metric === 'time' && rows.some((r) => r.privateSec > 0);

  // Doğruluk chip'i renk kodu: ≥%80 iyi, %50-79 orta, <%50 zayıf.
  const accuracyChipClass = (pct: number) =>
    pct >= 80
      ? 'bg-emerald-50 border-emerald-200 text-emerald-700 dark:bg-emerald-500/10 dark:border-emerald-500/30 dark:text-emerald-300'
      : pct >= 50
        ? 'bg-amber-50 border-amber-200 text-amber-700 dark:bg-amber-500/10 dark:border-amber-500/30 dark:text-amber-300'
        : 'bg-red-50 border-red-200 text-red-700 dark:bg-red-500/10 dark:border-red-500/30 dark:text-red-300';

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5 dark:bg-slate-800 dark:border-slate-700">
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
          Ders bazında dağılım
        </h2>
        <MetricToggle value={metric} onChange={setMetric} />
      </div>

      {rows.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {metric === 'time'
            ? 'Bu aralıkta çalışma süresi kaydı yok.'
            : 'Bu aralıkta soru çözülmedi.'}
        </p>
      ) : (
        <ul className="space-y-3">
          {rows.map(({ subject, sec, privateSec, questions, correct, graded }) => {
            const value = metric === 'time' ? sec : questions;
            const valueLabel =
              metric === 'time' ? formatHours(sec) : `${questions.toLocaleString('tr-TR')} soru`;
            const color = colorMap[subject.id] || FALLBACK_COLOR;
            // Bar toplam genişliği aynı kalır; özel derse düşen pay bar'ın
            // sonunda taralı bir dilim olarak ayrılır.
            const privatePct =
              metric === 'time' && sec > 0 ? (Math.min(privateSec, sec) / sec) * 100 : 0;
            return (
              <li key={subject.id}>
                <div className="flex items-center justify-between gap-3 mb-1">
                  <span className="flex items-center gap-2 min-w-0 text-sm font-medium text-slate-900 dark:text-slate-100">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: colorMap[subject.id] || FALLBACK_COLOR }}
                    />
                    <span className="truncate">{subject.name}</span>
                  </span>
                  <span className="flex items-center gap-2.5 shrink-0 text-xs text-slate-500 dark:text-slate-400">
                    {graded > 0 && (
                      <span
                        title={`${correct} / ${graded} soru`}
                        className={`rounded-full border px-2 py-0.5 font-medium tabular-nums ${accuracyChipClass(
                          Math.round((correct / graded) * 100),
                        )}`}
                      >
                        %{Math.round((correct / graded) * 100)} doğru
                      </span>
                    )}
                    <span className="font-medium text-slate-700 tabular-nums dark:text-slate-200">
                      {valueLabel}
                    </span>
                    <span className="w-9 text-right tabular-nums">
                      %{Math.round((value / totalValue) * 100)}
                    </span>
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-100 overflow-hidden dark:bg-slate-700">
                  <div
                    className="h-full rounded-full flex overflow-hidden transition-[width] duration-300 ease-out-quart"
                    style={{ width: `${(value / maxValue) * 100}%`, backgroundColor: color }}
                    title={
                      privatePct > 0
                        ? `${formatHours(sec)} · ders dinleme ${formatHours(privateSec)}`
                        : undefined
                    }
                  >
                    {privatePct > 0 && (
                      <>
                        <span className="h-full" style={{ width: `${100 - privatePct}%` }} />
                        <span
                          className="h-full"
                          style={{ width: `${privatePct}%`, background: stripedFill(color) }}
                        />
                      </>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {showPrivateLegend && (
        <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
          <span
            className="inline-block w-3 h-3 rounded-sm ring-1 ring-inset ring-slate-300 dark:ring-slate-600"
            style={{ background: stripedFill(FALLBACK_COLOR) }}
          />
          Taralı bölüm ders dinleme süresidir.
        </p>
      )}
    </section>
  );
}

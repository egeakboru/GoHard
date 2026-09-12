import { useMemo } from 'react';
import { formatDuration } from '../../lib/time';
import type { AggregateStats, DailyBucket } from '../../lib/stats';

interface Props {
  buckets: DailyBucket[]; // aralıktaki tüm günler (mobil sayfalamadan bağımsız)
  agg: AggregateStats; // aralık + filtre uygulanmış toplamlar
}

// "Detaylı bak" (günlük çözülen soru) altında görünen soru odaklı detaylar:
// soru/doğruluk metrikleri + gün gün renk kodlu doğruluk şeridi.
export default function QuestionsFocusDetails({ buckets, agg }: Props) {
  const m = useMemo(() => {
    const qDays = buckets.filter((b) => b.questionCount > 0);
    let best: DailyBucket | null = null;
    for (const b of qDays) {
      if (!best || b.questionCount > best.questionCount) best = b;
    }
    return { qDays: qDays.length, best };
  }, [buckets]);

  const wrong = agg.gradedQuestions - agg.totalCorrect;
  const secPerQuestion =
    agg.totalQuestions > 0 ? agg.questionSec / agg.totalQuestions : 0;
  const avgPerActiveDay = m.qDays > 0 ? agg.totalQuestions / m.qDays : 0;
  const fmtDay = (d: Date) => d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });

  const cellClass = (pct: number) =>
    pct >= 80
      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-200'
      : pct >= 50
        ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
        : 'bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200';

  return (
    <section className="mt-3 bg-white border border-slate-200 rounded-2xl p-5 dark:bg-slate-800 dark:border-slate-700">
      <h3 className="text-sm font-semibold text-slate-700 mb-4 dark:text-slate-200">
        Soru detayları
      </h3>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-6">
        <Tile label="Soru çözülen gün" value={`${m.qDays}/${buckets.length}`} />
        <Tile
          label="Aktif gün ort."
          value={
            m.qDays > 0
              ? `${avgPerActiveDay >= 10 ? Math.round(avgPerActiveDay) : Math.round(avgPerActiveDay * 10) / 10} soru`
              : '—'
          }
        />
        <Tile
          label="En iyi gün"
          value={m.best ? `${m.best.questionCount} soru` : '—'}
          sub={m.best ? fmtDay(m.best.date) : undefined}
        />
        <Tile
          label="Doğru / Yanlış"
          value={
            agg.gradedQuestions > 0
              ? `${agg.totalCorrect.toLocaleString('tr-TR')} / ${wrong.toLocaleString('tr-TR')}`
              : '—'
          }
        />
        <Tile
          label="Doğru oranı"
          value={agg.accuracy === null ? '—' : `%${Math.round(agg.accuracy * 100)}`}
        />
        <Tile
          label="Soru başına süre"
          value={secPerQuestion > 0 ? formatDuration(Math.round(secPerQuestion)) : '—'}
        />
      </div>

      <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
        Günlük doğruluk
      </p>
      {m.qDays === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Bu aralıkta soru çözülen gün yok.
        </p>
      ) : (
        <>
          <div className="flex flex-wrap gap-1.5">
            {buckets.map((b) => {
              if (b.questionCount === 0) {
                return (
                  <div
                    key={b.key}
                    className="w-7 h-7 rounded bg-slate-100 dark:bg-slate-700/60"
                    title={`${fmtDay(b.date)}: soru yok`}
                  />
                );
              }
              if (b.gradedCount === 0) {
                return (
                  <div
                    key={b.key}
                    className="w-7 h-7 rounded flex items-center justify-center text-[9px] font-semibold text-slate-400 bg-slate-100 dark:bg-slate-700/60 dark:text-slate-500"
                    title={`${fmtDay(b.date)}: ${b.questionCount} soru, sonuç bekleniyor`}
                  >
                    ?
                  </div>
                );
              }
              const pct = Math.round((b.correctCount / b.gradedCount) * 100);
              return (
                <div
                  key={b.key}
                  className={`w-7 h-7 rounded flex items-center justify-center text-[9px] font-semibold tabular-nums ${cellClass(pct)}`}
                  title={`${fmtDay(b.date)}: %${pct} doğru (${b.correctCount}/${b.gradedCount})`}
                >
                  {pct}
                </div>
              );
            })}
          </div>
          <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-2">
            Her kutu bir gün; sayı o günün doğruluk yüzdesi. Yeşil ≥%80 · sarı %50–79 · kırmızı
            &lt;%50.
          </p>
        </>
      )}
    </section>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-slate-50 dark:bg-slate-700/40 rounded-lg px-3 py-2">
      <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className="text-sm font-semibold tabular-nums dark:text-slate-100 mt-0.5">{value}</p>
      {sub && <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">{sub}</p>}
    </div>
  );
}

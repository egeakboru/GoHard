import { useMemo } from 'react';
import Segmented from './Segmented';
import { CARD } from './examUi';
import { inputBase } from '../../lib/ui';
import {
  EXAM_SECTIONS,
  PLACE_COLOR,
  formatNet,
  formatRank,
  isFlat,
  niceAxis,
  sectionSeriesList,
  seriesById,
  type ExamSeries,
} from '../../lib/exams';
import { EXAM_PLACE_LABEL, type Exam, type ExamKind } from '../../types';

export type TrendMetric = 'net' | 'rank';

interface Props {
  /** Kronolojik (eskiden yeniye) sıralı denemeler. */
  exams: Exam[];
  kind: ExamKind;
  seriesId: string; // 'total' | 'all' | bölüm id | alt ders id
  onSeriesChange: (id: string) => void;
  metric: TrendMetric;
  onMetricChange: (metric: TrendMetric) => void;
  /** Sıralama metriği yalnızca kurum denemelerinde anlamlı. */
  rankAvailable: boolean;
  selectedId: string | null;
  onSelect: (id: string) => void;
}

interface Point {
  exam: Exam;
  x: number; // 0..100
  value: number;
}

const fmtDay = (d: Date) =>
  d.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' });

export default function NetTrendChart({
  exams,
  kind,
  seriesId,
  onSeriesChange,
  metric,
  onMetricChange,
  rankAvailable,
  selectedId,
  onSelect,
}: Props) {
  const isRank = metric === 'rank';
  const sections = EXAM_SECTIONS[kind];

  // Seriler: "Tüm dersler" bölüm başına bir çizgi, diğerlerinde tek çizgi.
  // Sıralama metriğinde ders kırılımı yok — tek bir sıralama çizgisi çizilir.
  const series: ExamSeries[] = useMemo(() => {
    if (isRank) {
      return [
        {
          id: 'rank',
          kind: 'total',
          label: 'Sıralama',
          color: '#8b5cf6',
          max: 0,
          has: (e) => typeof e.rank === 'number' && e.rank > 0,
          value: (e) => e.rank as number,
        },
      ];
    }
    return seriesId === 'all' ? sectionSeriesList(kind) : [seriesById(kind, seriesId)];
  }, [isRank, seriesId, kind]);

  // X ekseni tüm denemelere göre sabit; seri verisi olmayan denemede nokta yok.
  // Kenarlardan %2 içeri alınır ki ilk/son nokta eksen çizgisine yapışmasın.
  const xOf = (i: number) => (exams.length <= 1 ? 50 : 2 + (i / (exams.length - 1)) * 96);

  const lines = useMemo(() => {
    return series.map((s) => {
      const points: Point[] = [];
      exams.forEach((exam, i) => {
        if (!s.has(exam)) return;
        points.push({ exam, x: xOf(i), value: s.value(exam) });
      });
      return { series: s, points };
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [series, exams]);

  const values = lines.flatMap((l) => l.points.map((p) => p.value));
  const axis = niceAxis(
    values.length > 0 ? Math.max(...values) : 1,
    values.length > 0 ? Math.min(...values, 0) : 0,
  );
  const span = axis.hi - axis.lo || 1;
  // Sıralamada küçük değer iyidir → eksen ters çevrilir, 1. sıra en tepede.
  const bottomPct = (v: number) => {
    const pct = ((v - axis.lo) / span) * 100;
    return isRank ? 100 - pct : pct;
  };
  const fmtValue = (v: number) => (isRank ? formatRank(v) : formatNet(v));

  const hasData = values.length > 0;
  const labelEvery = Math.max(1, Math.ceil(exams.length / 6));

  return (
    <section className={`${CARD} px-4 sm:px-6 pt-5 sm:pt-6 pb-4 sm:pb-6`}>
      <div className="flex items-start justify-between gap-3 flex-wrap mb-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            {isRank ? 'Sıralama gelişimi' : 'Net gelişimi'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 dark:text-slate-400">
            {isRank
              ? 'Yukarı çıkan çizgi daha iyi sıralama demek. Sadece sıralaması girilmiş denemeler.'
              : 'Her nokta bir deneme; renk denemenin nerede çözüldüğünü gösterir.'}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          {rankAvailable && (
            <Segmented
              value={metric}
              onChange={onMetricChange}
              ariaLabel="Grafik metriği"
              options={[
                { value: 'net', label: 'Net' },
                { value: 'rank', label: 'Sıralama' },
              ]}
            />
          )}
          {!isRank && (
            <select
              value={seriesId}
              onChange={(e) => onSeriesChange(e.target.value)}
              aria-label="Gösterilecek ders"
              className={`${inputBase} w-auto py-1.5 text-sm`}
            >
              <option value="total">Toplam net</option>
              <option value="all">Tüm dersler</option>
              <optgroup label="Bölümler">
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </optgroup>
              {sections.some((s) => !isFlat(s)) && (
                <optgroup label="Alt dersler">
                  {sections
                    .filter((s) => !isFlat(s))
                    .flatMap((s) =>
                      s.leaves.map((l) => (
                        <option key={l.id} value={l.id}>
                          {s.short} · {l.name}
                        </option>
                      )),
                    )}
                </optgroup>
              )}
            </select>
          )}
        </div>
      </div>

      {!hasData ? (
        <p className="py-12 text-center text-sm text-slate-500 dark:text-slate-400">
          {isRank
            ? 'Bu aralıkta sıralaması girilmiş deneme yok.'
            : 'Bu seçimde gösterilecek veri yok.'}
        </p>
      ) : (
        <>
          <div className="flex gap-2">
            <div className="relative h-56 sm:h-64 w-12 shrink-0">
              {axis.ticks.map((t) => (
                <span
                  key={t}
                  className="absolute right-1 text-[10px] text-slate-400 -translate-y-1/2 tabular-nums dark:text-slate-500"
                  style={{ bottom: `${bottomPct(t)}%` }}
                >
                  {fmtValue(t)}
                </span>
              ))}
            </div>

            <div className="flex-1 min-w-0">
              <div className="relative h-56 sm:h-64">
                {axis.ticks.map((t) => (
                  <div
                    key={t}
                    className="absolute left-0 right-0 border-t border-slate-100 dark:border-slate-700"
                    style={{ bottom: `${bottomPct(t)}%` }}
                  />
                ))}

                {/* Çizgiler: viewBox esnetilir, stroke kalınlığı sabit kalır. */}
                <svg
                  className="absolute inset-0 w-full h-full overflow-visible"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  aria-hidden
                >
                  {lines.map(
                    (l) =>
                      l.points.length > 1 && (
                        <polyline
                          key={l.series.id}
                          points={l.points
                            .map((p) => `${p.x},${100 - bottomPct(p.value)}`)
                            .join(' ')}
                          fill="none"
                          stroke={l.series.color}
                          strokeWidth={2}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          vectorEffect="non-scaling-stroke"
                        />
                      ),
                  )}
                </svg>

                {lines.map((l) =>
                  l.points.map((p) => {
                    const selected = selectedId === p.exam.id;
                    const single = lines.length === 1;
                    // Tek seride nokta rengi denemenin yerini gösterir; çok
                    // seride çizgileri ayırmak için dersin rengi kullanılır.
                    const color = single ? PLACE_COLOR[p.exam.place] : l.series.color;
                    return (
                      <button
                        key={`${l.series.id}:${p.exam.id}`}
                        type="button"
                        onClick={() => onSelect(p.exam.id)}
                        aria-pressed={selected}
                        title={`${fmtDay(p.exam.takenAt.toDate())} · ${EXAM_PLACE_LABEL[p.exam.place]} · ${l.series.label}: ${fmtValue(p.value)}`}
                        aria-label={`${fmtDay(p.exam.takenAt.toDate())} ${l.series.label} ${fmtValue(p.value)}`}
                        className={
                          'absolute -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-white ' +
                          'transition-transform duration-150 ease-out-quart hover:scale-125 ' +
                          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ' +
                          'dark:border-slate-800 ' +
                          (single ? 'h-3 w-3 ' : 'h-2.5 w-2.5 ') +
                          (selected ? 'ring-2 ring-brand-500 scale-125' : '')
                        }
                        style={{
                          left: `${p.x}%`,
                          bottom: `${bottomPct(p.value)}%`,
                          backgroundColor: color,
                        }}
                      />
                    );
                  }),
                )}
              </div>

              {/* Etiketler noktalarla aynı x konumunu kullanır; uçtakiler
                  taşmasın diye sola/sağa yaslanır. */}
              <div className="relative h-4 mt-2">
                {exams.map((e, i) => {
                  const last = i === exams.length - 1;
                  if (i % labelEvery !== 0 && !last) return null;
                  return (
                    <span
                      key={e.id}
                      className="absolute top-0 text-[10px] text-slate-500 dark:text-slate-400 whitespace-nowrap"
                      style={{
                        left: `${xOf(i)}%`,
                        transform:
                          i === 0 && exams.length > 1
                            ? 'translateX(-2px)'
                            : last && exams.length > 1
                              ? 'translateX(calc(-100% + 2px))'
                              : 'translateX(-50%)',
                      }}
                    >
                      {fmtDay(e.takenAt.toDate())}
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-x-4 gap-y-2 flex-wrap text-xs text-slate-600 dark:text-slate-300">
            {!isRank && lines.length > 1
              ? lines.map((l) => (
                  <span key={l.series.id} className="flex items-center gap-1.5">
                    <span
                      className="inline-block w-3 h-3 rounded-sm"
                      style={{ backgroundColor: l.series.color }}
                    />
                    {l.series.label}
                  </span>
                ))
              : (Object.keys(PLACE_COLOR) as Array<keyof typeof PLACE_COLOR>).map((p) => (
                  <span key={p} className="flex items-center gap-1.5">
                    <span
                      className="inline-block w-3 h-3 rounded-full"
                      style={{ backgroundColor: PLACE_COLOR[p] }}
                    />
                    {EXAM_PLACE_LABEL[p]}
                  </span>
                ))}
          </div>
        </>
      )}
    </section>
  );
}

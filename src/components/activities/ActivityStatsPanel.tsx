import { useMemo, useState } from 'react';
import { formatDuration, formatHours } from '../../lib/time';
import { pressable, focusRing } from '../../lib/ui';
import {
  activityColor,
  activityRecords,
  aggregate,
  aggregationsFor,
  dayStreak,
  effectiveAggregation,
  formatAggregate,
  logsOf,
  planAdherence,
  trendBuckets,
} from '../../lib/activities';
import { METRIC_AGGREGATION_LABEL } from '../../types';
import type {
  Activity,
  ActivityCategory,
  ActivityLog,
  ActivityMetric,
  CalendarActivityPlan,
  GoalPeriod,
  MetricAggregation,
} from '../../types';

interface Props {
  category: ActivityCategory;
  /** Bu kategorinin aktiviteleri (arşivlenmişler dahil — geçmiş yok sayılmaz). */
  activities: Activity[];
  /** Seçili dönemdeki kayıtlar. */
  periodLogs: ActivityLog[];
  /** Tüm kayıtlar — seri ve rekorlar geçmişin tamamını ister. */
  allLogs: ActivityLog[];
  periodPlans: CalendarActivityPlan[];
  /** Trend hangi dönemle çizilsin: hafta ya da ay. */
  trendPeriod: GoalPeriod;
  /**
   * Ölçünün nasıl özetleneceği değişti. Seçim ölçü tanımına yazılır; kartlar
   * ve üstteki özet de aynı tercihi kullanır.
   */
  onChangeAggregation?: (
    activity: Activity,
    metricId: string,
    aggregation: MetricAggregation,
  ) => void;
}

type BreakdownMetric = 'time' | 'count';

interface MetricRow {
  metric: ActivityMetric;
  value: number | null;
  options: MetricAggregation[];
  current: MetricAggregation;
}

const toggleBtn = (active: boolean) =>
  `px-2.5 py-1 rounded-lg text-xs font-medium ${pressable} ${focusRing} ` +
  'dark:focus-visible:ring-offset-slate-800 ' +
  (active
    ? 'bg-brand-600 text-white'
    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700');

export default function ActivityStatsPanel({
  category,
  activities,
  periodLogs,
  allLogs,
  periodPlans,
  trendPeriod,
  onChangeAggregation,
}: Props) {
  const [metric, setMetric] = useState<BreakdownMetric>('time');

  // Kategoride hiç süre tutan aktivite yoksa "süre" ekseni anlamsız —
  // kitap/vitamin gibi hobilerde sayfa kendini sayıya göre kurar.
  const tracksAnyDuration = activities.some((a) => a.tracksDuration);
  const effectiveMetric: BreakdownMetric = tracksAnyDuration ? metric : 'count';

  const totalSec = periodLogs.reduce((s, l) => s + (l.durationSec ?? 0), 0);
  const streak = useMemo(() => dayStreak(allLogs), [allLogs]);
  const adherence = planAdherence(periodPlans);

  const activeDays = useMemo(() => {
    const set = new Set<string>();
    for (const l of periodLogs) set.add(l.startedAt.toDate().toDateString());
    return set.size;
  }, [periodLogs]);

  const rows = useMemo(() => {
    return activities
      .map((activity) => {
        const own = logsOf(periodLogs, activity.id);
        return {
          activity,
          sec: own.reduce((s, l) => s + (l.durationSec ?? 0), 0),
          count: own.length,
        };
      })
      .filter((r) => (effectiveMetric === 'time' ? r.sec > 0 : r.count > 0))
      .sort((a, b) =>
        effectiveMetric === 'time' ? b.sec - a.sec : b.count - a.count,
      );
  }, [activities, periodLogs, effectiveMetric]);

  // Trend her zaman tüm geçmişten çizilir; dönem filtresi yalnızca üstteki
  // özetleri daraltır, grafiğin kendisi gidişatı göstermek için var.
  const buckets = useMemo(
    () => trendBuckets(allLogs, trendPeriod, trendPeriod === 'week' ? 8 : 6),
    [allLogs, trendPeriod],
  );

  const records = useMemo(
    () => activityRecords(activities, allLogs).slice(0, 6),
    [activities, allLogs],
  );

  // Ölçü özetleri, aktiviteye göre gruplu. Özetlenemeyen türler (metin,
  // seçenek) listeye girmez.
  const metricGroups = useMemo(() => {
    const groups: { activity: Activity; rows: MetricRow[] }[] = [];
    for (const activity of activities) {
      const own = logsOf(periodLogs, activity.id);
      const groupRows: MetricRow[] = [];
      for (const m of activity.metrics ?? []) {
        const options = aggregationsFor(m.kind);
        if (options.length === 0) continue;
        groupRows.push({
          metric: m,
          value: aggregate(m, own),
          options,
          current: effectiveAggregation(m),
        });
      }
      if (groupRows.length > 0) groups.push({ activity, rows: groupRows });
    }
    return groups;
  }, [activities, periodLogs]);

  // Aktivitenin kendi metriklerinden dönem özetleri (kitapta sayfa, gitarda tempo).
  const metricTotals = useMemo(() => {
    const out: { key: string; label: string; text: string }[] = [];
    for (const activity of activities) {
      const own = logsOf(periodLogs, activity.id);
      if (own.length === 0) continue;
      for (const m of activity.metrics ?? []) {
        if (!m.showInSummary) continue;
        const value = aggregate(m, own);
        if (value === null) continue;
        out.push({
          key: `${activity.id}:${m.id}`,
          label: `${activity.name} · ${m.label}`,
          text: formatAggregate(m, value),
        });
      }
    }
    return out;
  }, [activities, periodLogs]);

  // Hero ızgarası dört kutu. Sabit olanlar önce yerleşir (aktif gün, kayıt
  // başına süre, plan uyumu); artan yere aktivitenin kendi metrikleri girer.
  const fixedTiles = 2 + (tracksAnyDuration ? 1 : 0);
  const heroMetrics = metricTotals.slice(0, Math.max(0, 4 - fixedTiles));

  const heroLabel = tracksAnyDuration ? 'Toplam Süre' : 'Toplam Kayıt';
  const heroValue = tracksAnyDuration ? formatHours(totalSec) : String(periodLogs.length);
  const emptyText =
    category === 'sport'
      ? 'Bu dönemde spor kaydı yok.'
      : 'Bu dönemde hobi kaydı yok.';

  const maxBucket = Math.max(
    1,
    ...buckets.map((b) => (tracksAnyDuration ? b.sec : b.count)),
  );
  const maxRow = Math.max(
    1,
    ...rows.map((r) => (effectiveMetric === 'time' ? r.sec : r.count)),
  );
  const totalRow = Math.max(
    1,
    rows.reduce((s, r) => s + (effectiveMetric === 'time' ? r.sec : r.count), 0),
  );

  return (
    <div className="space-y-4">
      {/* Hero — İstatistik sayfasındaki gradyan kartla aynı dil. */}
      <section className="relative overflow-hidden rounded-2xl p-5 sm:p-6 text-white bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg shadow-brand-600/25 dark:shadow-none">
        <div className="pointer-events-none absolute -top-16 -right-16 w-56 h-56 rounded-full bg-white/10" />
        <div className="pointer-events-none absolute -bottom-24 -left-10 w-64 h-64 rounded-full bg-white/5" />

        <div className="relative flex flex-col sm:flex-row sm:items-center gap-5 sm:gap-8">
          <div className="shrink-0">
            <div className="text-xs uppercase tracking-wide text-white/70">{heroLabel}</div>
            <div className="text-4xl font-bold mt-1 tabular-nums">{heroValue}</div>
            <div className="flex items-center gap-2 mt-2 text-xs text-white/70 flex-wrap">
              <span>{periodLogs.length} kayıt</span>
              {streak.current > 0 && (
                <span
                  title={`En uzun seri: ${streak.longest} gün`}
                  className="inline-flex items-center gap-1 rounded-full bg-white/15 border border-white/25 px-2 py-0.5 font-medium text-white"
                >
                  🔥 {streak.current} gün seri
                  {streak.longest > streak.current && (
                    <span className="font-normal text-white/70">
                      · rekor {streak.longest}
                    </span>
                  )}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-3 sm:flex-1 sm:border-l sm:border-white/20 sm:pl-8">
            <HeroMetric label="Aktif Gün" value={String(activeDays)} />
            {tracksAnyDuration && (
              <HeroMetric
                label="Kayıt Başına"
                value={
                  periodLogs.length > 0
                    ? formatDuration(Math.round(totalSec / periodLogs.length))
                    : '—'
                }
              />
            )}
            <HeroMetric
              label="Plan Uyumu"
              value={
                adherence.planned === 0
                  ? '—'
                  : `%${Math.round(adherence.ratio * 100)}`
              }
            />
            {heroMetrics.map((m) => (
              <HeroMetric key={m.key} label={m.label} value={m.text} />
            ))}
          </div>
        </div>
      </section>

      {/* Aktiviteye göre dağılım */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 dark:bg-slate-800 dark:border-slate-700">
        <div className="flex items-center justify-between gap-3 mb-4">
          <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
            Aktiviteye göre dağılım
          </h2>
          {tracksAnyDuration && (
            <div className="flex gap-1 rounded-lg bg-slate-100 p-0.5 dark:bg-slate-700/60">
              <button
                type="button"
                onClick={() => setMetric('time')}
                className={toggleBtn(metric === 'time')}
              >
                Süre
              </button>
              <button
                type="button"
                onClick={() => setMetric('count')}
                className={toggleBtn(metric === 'count')}
              >
                Kayıt
              </button>
            </div>
          )}
        </div>

        {rows.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">{emptyText}</p>
        ) : (
          <ul className="space-y-3">
            {rows.map(({ activity, sec, count }) => {
              const value = effectiveMetric === 'time' ? sec : count;
              const valueLabel =
                effectiveMetric === 'time' ? formatHours(sec) : `${count} kayıt`;
              const color = activityColor(activity);
              return (
                <li key={activity.id}>
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <span className="flex items-center gap-2 min-w-0 text-sm font-medium text-slate-900 dark:text-slate-100">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: color }}
                      />
                      <span className="truncate">{activity.name}</span>
                    </span>
                    <span className="shrink-0 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                      {valueLabel}
                      <span className="ml-1.5 text-slate-400 dark:text-slate-500">
                        %{Math.round((value / totalRow) * 100)}
                      </span>
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden dark:bg-slate-700">
                    <div
                      className="h-full rounded-full transition-[width] duration-300 ease-out-quart"
                      style={{
                        width: `${Math.max(2, (value / maxRow) * 100)}%`,
                        backgroundColor: color,
                      }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Ölçüler: özet türü burada, gösterirken seçilir. */}
      {metricGroups.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 dark:bg-slate-800 dark:border-slate-700">
          <h2 className="text-sm font-semibold text-slate-700 mb-1 dark:text-slate-200">
            Ölçüler
          </h2>
          <p className="text-xs text-slate-500 mb-4 dark:text-slate-400">
            Seçili dönemin özeti. Bir ölçünün nasıl özetleneceğini yanındaki kutudan
            değiştirebilirsin; seçimin kaydedilir ve kartlarda da kullanılır.
          </p>

          <div className="space-y-4">
            {metricGroups.map(({ activity, rows: groupRows }) => (
              <div key={activity.id}>
                <div className="flex items-center gap-2 text-sm font-medium text-slate-900 mb-1 dark:text-slate-100">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: activityColor(activity) }}
                  />
                  <span className="truncate">{activity.name}</span>
                </div>
                <ul className="divide-y divide-slate-100 dark:divide-slate-700/60">
                  {groupRows.map((r) => (
                    <li key={r.metric.id} className="py-2 flex items-center gap-3">
                      <span className="flex-1 min-w-0 truncate text-sm text-slate-600 dark:text-slate-300">
                        {r.metric.label}
                      </span>
                      {r.options.length > 1 ? (
                        <select
                          value={r.current}
                          onChange={(e) =>
                            onChangeAggregation?.(
                              activity,
                              r.metric.id,
                              e.target.value as MetricAggregation,
                            )
                          }
                          disabled={!onChangeAggregation}
                          aria-label={`${activity.name} · ${r.metric.label} nasıl özetlensin`}
                          className="shrink-0 text-xs rounded-lg border border-slate-300 bg-white pl-2 pr-7 py-1 text-slate-600 focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-200"
                        >
                          {r.options.map((a) => (
                            <option key={a} value={a}>
                              {METRIC_AGGREGATION_LABEL[a]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="shrink-0 text-xs text-slate-400 dark:text-slate-500">
                          {METRIC_AGGREGATION_LABEL[r.current]}
                        </span>
                      )}
                      <span className="shrink-0 min-w-[4.5rem] text-right text-sm font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatAggregate(r.metric, r.value)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Trend */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 dark:bg-slate-800 dark:border-slate-700">
        <h2 className="text-sm font-semibold text-slate-700 mb-4 dark:text-slate-200">
          {trendPeriod === 'week' ? 'Son 8 hafta' : 'Son 6 ay'}
        </h2>
        <div className="flex items-end gap-2 h-32">
          {buckets.map((b) => {
            const value = tracksAnyDuration ? b.sec : b.count;
            const pct = (value / maxBucket) * 100;
            return (
              <div
                key={b.range.from.toISOString()}
                className="flex-1 flex flex-col items-center gap-1 min-w-0"
                title={`${b.label}: ${tracksAnyDuration ? formatDuration(b.sec) : `${b.count} kayıt`}`}
              >
                <span className="text-[10px] text-slate-400 tabular-nums dark:text-slate-500">
                  {value > 0 ? barLabel(b.sec, b.count, tracksAnyDuration) : ''}
                </span>
                <div className="w-full flex-1 flex items-end">
                  <div
                    className="w-full rounded-t bg-brand-500 transition-[height] duration-300 ease-out-quart dark:bg-brand-400"
                    style={{ height: `${Math.max(value > 0 ? 4 : 0, pct)}%` }}
                  />
                </div>
                <span className="text-[10px] text-slate-500 truncate w-full text-center dark:text-slate-400">
                  {b.label}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      {/* Rekorlar */}
      {records.length > 0 && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 dark:bg-slate-800 dark:border-slate-700">
          <h2 className="text-sm font-semibold text-slate-700 mb-1 dark:text-slate-200">
            Rekorlar
          </h2>
          <p className="text-xs text-slate-500 mb-4 dark:text-slate-400">
            Yukarıda "En yüksek" ya da "En düşük" olarak özetlenen ölçülerin tüm zamanlardaki
            en iyisi.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {records.map((r) => (
              <div
                key={`${r.activity.id}:${r.metric.id}`}
                className="rounded-xl border border-slate-200 p-3 dark:border-slate-700"
              >
                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: activityColor(r.activity) }}
                  />
                  <span className="truncate">{r.activity.name}</span>
                </div>
                <div className="text-lg font-bold text-slate-900 mt-1 tabular-nums dark:text-slate-100">
                  {r.text}
                </div>
                <div className="text-xs text-slate-500 truncate dark:text-slate-400">
                  {r.metric.label}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/**
 * Çubuk üstü etiket. `formatHours` burada fazla uzun ("3sa 20dk"); 8 çubuk
 * mobilde yan yana durduğu için tek parçalı kısa biçim kullanılır.
 */
function barLabel(sec: number, count: number, byDuration: boolean): string {
  if (!byDuration) return String(count);
  if (sec < 3600) return `${Math.round(sec / 60)}dk`;
  const hours = sec / 3600;
  return `${hours < 10 ? hours.toFixed(1) : Math.round(hours)}sa`;
}

function HeroMetric({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] uppercase tracking-wide truncate text-white/60">{label}</div>
      <div className="text-lg font-semibold mt-0.5 tabular-nums truncate">{value}</div>
    </div>
  );
}

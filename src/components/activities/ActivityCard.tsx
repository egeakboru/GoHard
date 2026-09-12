import { pressable, focusRing, focusRingNeutral } from '../../lib/ui';
import { formatDuration } from '../../lib/time';
import {
  activityColor,
  doneToday,
  goalLabel,
  goalProgress,
  goalStreak,
  logsInRange,
  periodRange,
  planAdherence,
  summarize,
} from '../../lib/activities';
import {
  ACTIVITY_CATEGORY_LABEL,
  type Activity,
  type ActivityGoal,
  type ActivityLog,
  type CalendarActivityPlan,
} from '../../types';

interface Props {
  activity: Activity;
  /** Bu aktivitenin tüm kayıtları (seri hesabı geçmişin tamamını ister). */
  allLogs: ActivityLog[];
  /** Seçili dönemdeki kayıtlar (özet bunları kullanır). */
  periodLogs: ActivityLog[];
  /** Seçili dönemdeki takvim planları (plan uyumu için). */
  periodPlans: CalendarActivityPlan[];
  goals: ActivityGoal[];
  running: boolean;
  onStart: () => void;
  onLog: () => void;
  onEdit: () => void;
  onGoal: (goal?: ActivityGoal) => void;
}

const actionBtn =
  `px-3 py-1.5 rounded-lg text-sm font-medium border ${pressable} ${focusRing} ` +
  'border-slate-300 text-slate-700 hover:bg-slate-50 ' +
  'dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-800';

const primarySmall =
  `px-3 py-1.5 rounded-lg text-sm font-medium bg-brand-600 text-white hover:bg-brand-700 ${pressable} ${focusRing} ` +
  'dark:focus-visible:ring-offset-slate-800';

export default function ActivityCard({
  activity,
  allLogs,
  periodLogs,
  periodPlans,
  goals,
  running,
  onStart,
  onLog,
  onEdit,
  onGoal,
}: Props) {
  const color = activityColor(activity);
  const summary = summarize(activity, periodLogs);
  const today = doneToday(allLogs);
  const adherence = planAdherence(periodPlans);

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 dark:bg-slate-800 dark:border-slate-700">
      <div className="flex items-start gap-3">
        <span
          className="w-3 h-3 rounded-full mt-1.5 shrink-0"
          style={{ backgroundColor: color }}
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="font-semibold text-slate-900 dark:text-slate-100">
              {activity.name}
            </h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
              {ACTIVITY_CATEGORY_LABEL[activity.category]}
            </span>
            {today && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300">
                bugün yapıldı
              </span>
            )}
            {running && (
              <span className="text-xs px-2 py-0.5 rounded-full bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300">
                çalışıyor
              </span>
            )}
          </div>

          <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            {summary.logCount === 0 ? (
              'Bu dönemde kayıt yok'
            ) : (
              <span className="flex flex-wrap gap-x-3 gap-y-1">
                <span>{summary.logCount} kayıt</span>
                {activity.tracksDuration && summary.totalSec > 0 && (
                  <span>{formatDuration(summary.totalSec)}</span>
                )}
                {summary.metrics
                  .filter((m) => m.metric.showInSummary)
                  .map((m) => (
                    <span key={m.metric.id}>
                      <span className="text-slate-400 dark:text-slate-500">
                        {m.metric.label}:{' '}
                      </span>
                      {m.text}
                    </span>
                  ))}
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={onEdit}
          className={`shrink-0 w-8 h-8 grid place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 ${pressable} ${focusRingNeutral} dark:hover:bg-slate-700 dark:hover:text-slate-200 dark:focus-visible:ring-offset-slate-800`}
          aria-label="Aktiviteyi düzenle"
          title="Aktiviteyi düzenle"
        >
          ⚙
        </button>
      </div>

      {/* Plan uyumu: takvime koyduklarının kaçı gerçek oldu. Spor takibinde
          asıl kaybın yaşandığı yer burası — plan ile kayıt arasındaki fark. */}
      {adherence.planned > 0 && (
        <div className="mt-2 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>Takvim planı</span>
          <span className="flex-1 h-1 rounded-full bg-slate-200 overflow-hidden dark:bg-slate-600">
            <span
              className="block h-full rounded-full transition-[width] duration-300 ease-out-quart"
              style={{ width: `${Math.round(adherence.ratio * 100)}%`, backgroundColor: color }}
            />
          </span>
          <span className="tabular-nums">
            {adherence.done}/{adherence.planned} yapıldı
          </span>
        </div>
      )}

      {goals.length > 0 && (
        <div className="mt-3 space-y-2">
          {goals.map((goal) => {
            // Hedefin ilerlemesi sayfadaki dönem seçimine değil, hedefin kendi
            // dönemine bakar — "Tümü" seçiliyken haftalık hedefi tüm zamanların
            // toplamıyla kıyaslamak yanıltıcı olurdu.
            const goalLogs = logsInRange(allLogs, periodRange(goal.period, new Date()));
            const progress = goalProgress(activity, goal, goalLogs);
            const streak = goalStreak(activity, goal, allLogs);
            return (
              <button
                key={goal.id}
                type="button"
                onClick={() => onGoal(goal)}
                className={`w-full text-left rounded-xl bg-slate-50 px-3 py-2 hover:bg-slate-100 ${pressable} ${focusRingNeutral} dark:bg-slate-700/50 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-800`}
              >
                <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
                  <span>
                    {goal.mode === 'atMost' ? 'En fazla' : 'Hedef'} ·{' '}
                    {goalLabel(activity, goal)}
                  </span>
                  <span className="flex items-center gap-2">
                    {streak > 0 && (
                      <span className="text-amber-600 dark:text-amber-400">🔥 {streak}</span>
                    )}
                    <span className={progress.met ? 'text-emerald-600 dark:text-emerald-400' : ''}>
                      {progress.label}
                    </span>
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-slate-200 overflow-hidden dark:bg-slate-600">
                  <div
                    className="h-full rounded-full transition-[width] duration-300 ease-out-quart"
                    style={{
                      width: `${Math.round(progress.ratio * 100)}%`,
                      backgroundColor:
                        goal.mode === 'atMost' && !progress.met ? '#ef4444' : color,
                    }}
                  />
                </div>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {activity.tracksDuration && !running && (
          <button type="button" onClick={onStart} className={primarySmall}>
            Başlat
          </button>
        )}
        <button type="button" onClick={onLog} className={actionBtn}>
          Kayıt ekle
        </button>
        {goals.length === 0 && (
          <button type="button" onClick={() => onGoal()} className={actionBtn}>
            Hedef koy
          </button>
        )}
      </div>
    </div>
  );
}

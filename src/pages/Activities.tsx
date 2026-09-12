import { useMemo, useState } from 'react';
import { Timestamp } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { useActivities } from '../hooks/useActivities';
import { useActivityLogs } from '../hooks/useActivityLogs';
import { useActivityGoals } from '../hooks/useActivityGoals';
import { useActiveActivity } from '../hooks/useActiveActivity';
import { useCalendarItems } from '../hooks/useCalendarItems';
import { deleteActivityLog, setMetricAggregation, unlinkActivityPlan } from '../lib/db';
import { pressable, focusRing, PRIMARY_BTN, SEGMENT_ACTIVE, SEGMENT_INACTIVE } from '../lib/ui';
import {
  activitiesOfCategory,
  logsInRange,
  logsOf,
  logsOfActivities,
  periodRange,
  plansInRange,
  plansOf,
  plansOfActivities,
} from '../lib/activities';
import Timer from '../components/Timer';
import ActivityCard from '../components/activities/ActivityCard';
import ActivityFormModal from '../components/activities/ActivityFormModal';
import ActivityStatsPanel from '../components/activities/ActivityStatsPanel';
import GoalFormModal from '../components/activities/GoalFormModal';
import LogFormModal from '../components/activities/LogFormModal';
import LogList from '../components/activities/LogList';
import { ACTIVITY_CATEGORY_LABEL } from '../types';
import type {
  Activity,
  ActivityCategory,
  ActivityGoal,
  ActivityLog,
  MetricAggregation,
  SessionPauseRecord,
} from '../types';

type PeriodMode = 'week' | 'month' | 'all';
type Tab = 'list' | 'stats';

const PERIOD_LABEL: Record<PeriodMode, string> = {
  week: 'Bu hafta',
  month: 'Bu ay',
  all: 'Tümü',
};

const EMPTY_COPY: Record<ActivityCategory, { title: string; hint: string; cta: string }> = {
  sport: {
    title: 'Henüz spor eklenmedi. Önce ne takip edeceğini tanımla — koşu, ağırlık, yüzme…',
    hint: 'Her sporda neyin ölçüleceğine sen karar veriyorsun.',
    cta: 'İlk sporunu ekle',
  },
  hobby: {
    title: 'Henüz hobi eklenmedi. Önce ne takip edeceğini tanımla — gitar, kitap, çizim…',
    hint: 'Her hobide neyin ölçüleceğine sen karar veriyorsun.',
    cta: 'İlk hobini ekle',
  },
};

interface Props {
  category: ActivityCategory;
}

/**
 * Spor ve Hobi ayrı sayfalardır ama tek bileşenle çizilir — akış birebir aynı,
 * değişen tek şey hangi kategorinin aktiviteleri gösterildiği. İki dosyaya
 * kopyalamak, ileride birinde yapılan düzeltmenin diğerine geçmemesi demekti.
 */
export default function Activities({ category }: Props) {
  const { user } = useAuth();
  const { activities: allActivities, loading: loadingActivities } = useActivities();
  const { logs: allLogsRaw, loading: loadingLogs } = useActivityLogs();
  const { goals } = useActivityGoals();
  const { activityPlans } = useCalendarItems();
  const timer = useActiveActivity();

  const [period, setPeriod] = useState<PeriodMode>('week');
  const [tab, setTab] = useState<Tab>('list');
  const [showArchived, setShowArchived] = useState(false);

  const [activityForm, setActivityForm] = useState<{ open: boolean; editing: Activity | null }>({
    open: false,
    editing: null,
  });
  const [logForm, setLogForm] = useState<{
    open: boolean;
    activity: Activity | null;
    editing: ActivityLog | null;
    fromTimer: { durationSec: number; startedAt: Date; pauses?: SessionPauseRecord[] } | null;
  }>({ open: false, activity: null, editing: null, fromTimer: null });
  const [goalForm, setGoalForm] = useState<{
    open: boolean;
    activity: Activity | null;
    editing: ActivityGoal | null;
  }>({ open: false, activity: null, editing: null });

  // Sayfanın dünyası: yalnızca bu kategorinin aktiviteleri ve onların kayıtları.
  const activities = useMemo(
    () => activitiesOfCategory(allActivities, category),
    [allActivities, category],
  );
  const logs = useMemo(
    () => logsOfActivities(allLogsRaw, activities),
    [allLogsRaw, activities],
  );
  const plans = useMemo(
    () => plansOfActivities(activityPlans, activities),
    [activityPlans, activities],
  );

  const visible = useMemo(
    () => activities.filter((a) => showArchived || !a.archived),
    [activities, showArchived],
  );

  const activityById = useMemo(() => {
    const map: Record<string, Activity> = {};
    for (const a of activities) map[a.id] = a;
    return map;
  }, [activities]);

  // Seçili dönemdeki kayıtlar. "Tümü" seçiliyse filtre uygulanmaz.
  const periodLogs = useMemo(() => {
    if (period === 'all') return logs;
    return logsInRange(logs, periodRange(period, new Date()));
  }, [logs, period]);

  const periodPlans = useMemo(() => {
    if (period === 'all') return plans;
    return plansInRange(plans, periodRange(period, new Date()));
  }, [plans, period]);

  const goalsByActivity = useMemo(() => {
    const map: Record<string, ActivityGoal[]> = {};
    for (const g of goals) {
      (map[g.activityId] ??= []).push(g);
    }
    return map;
  }, [goals]);

  // Kronometre tüm uygulamada tek; koşarken hobi sayfasına geçilse de görünür
  // kalmalı, yoksa açık unutulmuş bir sayaç kaybolur.
  const runningActivity = timer.active
    ? (allActivities.find((a) => a.id === timer.active!.activityId) ?? null)
    : null;

  const finishTimer = () => {
    if (!timer.active || !runningActivity) return;
    const now = Date.now();
    const pauses: SessionPauseRecord[] = (timer.active.pauses ?? []).map((p) => ({
      pausedAt: Timestamp.fromMillis(p.pausedAt),
      resumedAt: Timestamp.fromMillis(p.resumedAt ?? now),
    }));
    setLogForm({
      open: true,
      activity: runningActivity,
      editing: null,
      fromTimer: {
        durationSec: timer.elapsedSec,
        startedAt: new Date(timer.active.startedAt),
        pauses,
      },
    });
  };

  const onDeleteLog = async (log: ActivityLog) => {
    if (!user) return;
    if (!window.confirm('Bu kayıt silinsin mi?')) return;
    await deleteActivityLog(user.uid, log.id);
    // Kayıt bir takvim planından geldiyse plan yeniden "yapılmadı" olur —
    // yoksa silinmiş bir kayda bağlı kalıp uyumu şişirirdi.
    if (log.planId) await unlinkActivityPlan(user.uid, log.planId);
  };

  // İstatistikte özet türü değişince ölçü tanımına yazılır; kart ve özet de aynısını kullanır.
  const onChangeAggregation = (
    activity: Activity,
    metricId: string,
    aggregation: MetricAggregation,
  ) => {
    if (!user) return;
    void setMetricAggregation(user.uid, activity, metricId, aggregation);
  };

  if (!user) return null;

  const loading = loadingActivities || loadingLogs;
  const archivedCount = activities.filter((a) => a.archived).length;
  const copy = EMPTY_COPY[category];
  const title = category === 'sport' ? 'Spor' : 'Hobi';

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{title}</h1>
        <button
          type="button"
          onClick={() => setActivityForm({ open: true, editing: null })}
          className={PRIMARY_BTN}
        >
          {category === 'sport' ? 'Yeni spor' : 'Yeni hobi'}
        </button>
      </div>

      {/* Kronometre: aktifken sayfanın en önemli öğesi odur. */}
      {timer.active && runningActivity && (
        <div className="bg-white border border-brand-200 rounded-2xl p-5 dark:bg-slate-800 dark:border-brand-500/40">
          <Timer
            seconds={timer.elapsedSec}
            label={`${runningActivity.name} · ${ACTIVITY_CATEGORY_LABEL[runningActivity.category]}`}
          />
          <div className="mt-4 flex justify-center gap-2 flex-wrap">
            {timer.paused ? (
              <button type="button" onClick={timer.resume} className={PRIMARY_BTN}>
                Devam et
              </button>
            ) : (
              <button
                type="button"
                onClick={timer.pause}
                className={`px-4 py-2 rounded-lg text-sm font-medium border border-slate-300 text-slate-700 hover:bg-slate-50 ${pressable} ${focusRing} dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700`}
              >
                Mola
              </button>
            )}
            <button type="button" onClick={finishTimer} className={PRIMARY_BTN}>
              Bitir ve kaydet
            </button>
            <button
              type="button"
              onClick={() => {
                if (window.confirm('Kronometre iptal edilsin mi? Kayıt oluşmaz.')) timer.clear();
              }}
              className={`px-4 py-2 rounded-lg text-sm text-slate-500 hover:bg-slate-100 ${pressable} ${focusRing} dark:text-slate-400 dark:hover:bg-slate-700`}
            >
              İptal
            </button>
          </div>
        </div>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        <div className="flex gap-2 flex-1 min-w-[16rem]">
          {(['week', 'month', 'all'] as PeriodMode[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPeriod(p)}
              className={period === p ? SEGMENT_ACTIVE : SEGMENT_INACTIVE}
            >
              {PERIOD_LABEL[p]}
            </button>
          ))}
        </div>
        {archivedCount > 0 && tab === 'list' && (
          <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={showArchived}
              onChange={(e) => setShowArchived(e.target.checked)}
              className="rounded"
            />
            Arşivlenmişler
          </label>
        )}
      </div>

      {loading ? (
        <div className="text-sm text-slate-500 dark:text-slate-400">Yükleniyor…</div>
      ) : visible.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center dark:bg-slate-800 dark:border-slate-700">
          <p className="text-slate-600 dark:text-slate-300">{copy.title}</p>
          <p className="text-sm text-slate-500 mt-1 dark:text-slate-400">{copy.hint}</p>
          <button
            type="button"
            onClick={() => setActivityForm({ open: true, editing: null })}
            className={`${PRIMARY_BTN} mt-4`}
          >
            {copy.cta}
          </button>
        </div>
      ) : (
        <>
          {/* Kayıtlar ile istatistik ayrı sekmelerde — ikisi de uzun, alt alta
              yığıldıklarında hiçbiri düzgün okunmuyordu. */}
          <div className="flex gap-1 rounded-xl bg-slate-100 p-1 w-full sm:w-auto sm:inline-flex dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setTab('list')}
              className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-sm font-medium ${pressable} ${focusRing} ${
                tab === 'list'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              Aktiviteler
            </button>
            <button
              type="button"
              onClick={() => setTab('stats')}
              className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-sm font-medium ${pressable} ${focusRing} ${
                tab === 'stats'
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-slate-100'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              İstatistik
            </button>
          </div>

          {tab === 'list' ? (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {visible.map((activity) => (
                  <ActivityCard
                    key={activity.id}
                    activity={activity}
                    allLogs={logsOf(logs, activity.id)}
                    periodLogs={logsOf(periodLogs, activity.id)}
                    periodPlans={plansOf(periodPlans, activity.id)}
                    goals={goalsByActivity[activity.id] ?? []}
                    running={timer.active?.activityId === activity.id}
                    onStart={() => timer.start(activity.id)}
                    onLog={() =>
                      setLogForm({
                        open: true,
                        activity,
                        editing: null,
                        fromTimer: null,
                      })
                    }
                    onEdit={() => setActivityForm({ open: true, editing: activity })}
                    onGoal={(goal) =>
                      setGoalForm({ open: true, activity, editing: goal ?? null })
                    }
                  />
                ))}
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-4 dark:bg-slate-800 dark:border-slate-700">
                <h2 className="font-semibold text-slate-900 mb-1 dark:text-slate-100">
                  Kayıtlar
                </h2>
                <LogList
                  logs={periodLogs}
                  activityById={activityById}
                  onEdit={(log) =>
                    setLogForm({
                      open: true,
                      activity: activityById[log.activityId] ?? null,
                      editing: log,
                      fromTimer: null,
                    })
                  }
                  onDelete={onDeleteLog}
                />
              </div>
            </>
          ) : (
            <ActivityStatsPanel
              category={category}
              activities={activities}
              periodLogs={periodLogs}
              allLogs={logs}
              periodPlans={periodPlans}
              trendPeriod={period === 'month' ? 'month' : 'week'}
              onChangeAggregation={onChangeAggregation}
            />
          )}
        </>
      )}

      <ActivityFormModal
        open={activityForm.open}
        editing={activityForm.editing}
        defaultCategory={category}
        colorSeed={allActivities.length}
        onClose={() => setActivityForm({ open: false, editing: null })}
      />

      <LogFormModal
        open={logForm.open}
        activity={logForm.activity}
        editing={logForm.editing}
        timer={logForm.fromTimer}
        onSaved={() => {
          // Kronometreden kaydedildiyse sayaç sıfırlanır.
          if (logForm.fromTimer) timer.clear();
        }}
        onClose={() =>
          setLogForm({
            open: false,
            activity: null,
            editing: null,
            fromTimer: null,
          })
        }
      />

      <GoalFormModal
        open={goalForm.open}
        activity={goalForm.activity}
        editing={goalForm.editing}
        onClose={() => setGoalForm({ open: false, activity: null, editing: null })}
      />
    </div>
  );
}

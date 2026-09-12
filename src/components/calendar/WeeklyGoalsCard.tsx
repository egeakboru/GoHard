import { useMemo, useState } from 'react';
import { useStatsSessions } from '../../hooks/useStatsSessions';
import { useWeeklyGoals } from '../../hooks/useWeeklyGoals';
import { addDays, formatWeekHeader, startOfWeek } from '../../lib/calendar';
import WeeklyGoalsFormModal from './WeeklyGoalsFormModal';

export default function WeeklyGoalsCard() {
  // Senkronlu denemeler de sayılır: Deneme artık oturum değil, deneme kaydı olarak tutuluyor.
  const { sessions } = useStatsSessions();
  const { goals, loading } = useWeeklyGoals();
  const [editOpen, setEditOpen] = useState(false);

  const { totalSec, totalQuestions } = useMemo(() => {
    const weekStart = startOfWeek(new Date());
    const weekEnd = addDays(weekStart, 7); // exclusive
    let sec = 0;
    let q = 0;
    sessions.forEach((s) => {
      const t = s.startedAt.toDate();
      if (t >= weekStart && t < weekEnd) {
        sec += s.durationSec ?? 0;
        q += s.questionCount ?? 0;
      }
    });
    return { totalSec: sec, totalQuestions: q };
  }, [sessions]);

  const hoursSpent = totalSec / 3600;
  const qGoal = goals?.questionCount ?? 0;
  const hGoal = goals?.studyHours ?? 0;
  const qPct = qGoal > 0 ? Math.min(100, Math.round((totalQuestions / qGoal) * 100)) : 0;
  const hPct = hGoal > 0 ? Math.min(100, Math.round((hoursSpent / hGoal) * 100)) : 0;
  const weekLabel = formatWeekHeader(new Date());

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-5 mb-4 dark:bg-slate-800 dark:border-slate-700">
      <div className="flex items-center justify-between gap-3 mb-3 flex-wrap">
        <div className="min-w-0">
          <h3 className="text-base font-semibold dark:text-slate-100">Haftalık Hedef</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">{weekLabel}</p>
        </div>
        <button
          type="button"
          onClick={() => setEditOpen(true)}
          className={
            'shrink-0 text-sm text-brand-600 px-3 py-1.5 rounded-lg ' +
            'transition-[transform,background-color] duration-150 ease-out-quart ' +
            'hover:bg-brand-50 active:scale-[0.98] ' +
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
            'dark:text-brand-300 dark:hover:bg-brand-500/10 dark:focus-visible:ring-offset-slate-800'
          }
        >
          {goals ? 'Hedefleri düzenle' : 'Hedef belirle'}
        </button>
      </div>

      {loading ? (
        <GoalsSkeleton />
      ) : !goals ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Henüz haftalık hedef belirlemedin. "Hedef belirle" diyerek soru sayısı ve çalışma saati
          için bir hedef gir; sistem otomatik olarak bu haftanın oturumlarından ilerlemeni hesaplar.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <GoalBar
            label="Soru"
            current={totalQuestions}
            target={qGoal}
            pct={qPct}
            formatter={(v) => String(Math.round(v))}
          />
          <GoalBar
            label="Çalışma"
            current={hoursSpent}
            target={hGoal}
            pct={hPct}
            suffix="sa"
            formatter={(v) => v.toFixed(1)}
          />
        </div>
      )}

      <WeeklyGoalsFormModal
        open={editOpen}
        existing={goals}
        onClose={() => setEditOpen(false)}
      />
    </div>
  );
}

function GoalsSkeleton() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {[0, 1].map((i) => (
        <div key={i}>
          <div className="flex items-baseline justify-between mb-1.5 gap-2">
            <span className="h-3 w-16 rounded bg-slate-200 animate-pulse dark:bg-slate-700" />
            <span className="h-3 w-20 rounded bg-slate-200 animate-pulse dark:bg-slate-700" />
          </div>
          <div className="h-2 rounded-full bg-slate-100 animate-pulse dark:bg-slate-700" />
          <div className="h-2 w-6 rounded mt-2 bg-slate-100 animate-pulse dark:bg-slate-700" />
        </div>
      ))}
    </div>
  );
}

interface GoalBarProps {
  label: string;
  current: number;
  target: number;
  pct: number;
  suffix?: string;
  formatter: (v: number) => string;
}

function GoalBar({ label, current, target, pct, suffix = '', formatter }: GoalBarProps) {
  const achieved = pct >= 100;
  return (
    <div>
      <div className="flex items-baseline justify-between mb-1.5 gap-2">
        <span className="text-sm font-medium dark:text-slate-200">{label}</span>
        <span className="text-sm text-slate-600 dark:text-slate-300 truncate">
          <strong
            className={achieved ? 'text-green-600 dark:text-green-400' : 'dark:text-slate-100'}
          >
            {formatter(current)}
            {suffix}
          </strong>{' '}
          <span className="text-slate-400 dark:text-slate-500">/</span> {formatter(target)}
          {suffix}
          {achieved && <span className="ml-1 text-green-600 dark:text-green-400">✓</span>}
        </span>
      </div>
      <div
        className="h-2 rounded-full bg-slate-100 overflow-hidden dark:bg-slate-700"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${label} ilerlemesi: %${pct}`}
      >
        <div
          className={
            'h-full rounded-full transition-[width] duration-500 ease-out-quart ' +
            (achieved ? 'bg-green-500' : 'bg-brand-600')
          }
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="text-xs text-slate-500 mt-1 dark:text-slate-400">%{pct}</p>
    </div>
  );
}

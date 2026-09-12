import type { CalendarWorkoutPlan } from '../../types';
import { formatTimeOfDay } from '../../lib/calendar';
import { WORKOUT_COLOR } from '../../lib/workout';

interface Props {
  plan: CalendarWorkoutPlan;
  onClick: (plan: CalendarWorkoutPlan) => void;
  /** Saat etiketini gizler (ay görünümündeki compact mod) */
  compact?: boolean;
  /** Zaman ızgarasında kutuyu süreye göre tüm yüksekliğe yayar */
  fill?: boolean;
}

/** Takvimdeki antrenman planı ("Leg Day"). Yapıldığında ✓ ve üstü çizili. */
export default function WorkoutPlanChip({ plan, onClick, compact = false, fill = false }: Props) {
  const bg = plan.color || WORKOUT_COLOR;
  const start = plan.startsAt.toDate();
  const done = !!plan.workoutId || (plan.completion ?? 0) >= 100;
  const completion = done ? 100 : (plan.completion ?? 0);
  const badge = done ? '✓' : completion > 0 ? `%${completion}` : '';

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick(plan);
      }}
      className={
        'relative w-full text-left rounded px-2 py-1 pb-1.5 text-[13px] font-medium text-white overflow-hidden ' +
        'transition-[transform,filter] duration-150 ease-out-quart ' +
        'hover:brightness-110 active:scale-[0.98] ' +
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
        'dark:focus-visible:ring-offset-slate-800 ' +
        (fill ? 'h-full' : '')
      }
      style={{ backgroundColor: bg }}
      title={`${plan.name} · antrenman${done ? ' · yapıldı' : ''}`}
    >
      <span className="flex items-center gap-1">
        {!compact && !plan.allDay && (
          <span className="opacity-90 shrink-0">{formatTimeOfDay(start)}</span>
        )}
        <span className={`truncate ${done ? 'line-through opacity-80' : ''}`}>{plan.name}</span>
        {badge && (
          <span className="ml-auto shrink-0 text-[10px] font-semibold opacity-90 tabular-nums">
            {badge}
          </span>
        )}
      </span>
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-black/20" />
      <span
        className="pointer-events-none absolute left-0 bottom-0 h-[2px] bg-white/80 transition-[width] duration-200 ease-out-quart"
        style={{ width: `${completion}%` }}
      />
    </button>
  );
}

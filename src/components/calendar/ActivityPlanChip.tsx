import type { Activity, CalendarActivityPlan } from '../../types';
import { formatTimeOfDay } from '../../lib/calendar';
import { activityColor, planIsDone, planTargetText } from '../../lib/activities';

interface Props {
  plan: CalendarActivityPlan;
  activitiesById: Record<string, Activity>;
  onClick: (plan: CalendarActivityPlan) => void;
  /** Saat etiketini gizler (ay görünümündeki compact mod) */
  compact?: boolean;
  /** Zaman ızgarasında kutuyu süreye göre tüm yüksekliğe yayar */
  fill?: boolean;
}

/**
 * Ders Programı chip'inin spor/hobi kardeşi. Görsel dil aynı — tek fark,
 * rozette çalışma türü yerine planlanan hedef (ör. "5 km") yazması.
 */
export default function ActivityPlanChip({
  plan,
  activitiesById,
  onClick,
  compact = false,
  fill = false,
}: Props) {
  const activity = activitiesById[plan.activityId];
  const name = activity?.name ?? 'Silinmiş aktivite';
  const bg = plan.color || activityColor(activity);
  const start = plan.startsAt.toDate();
  const completion = plan.completion ?? 0;
  const done = planIsDone(plan);
  const target = planTargetText(activity, plan, 1);

  const badge = done ? '✓' : target || (completion > 0 ? `%${completion}` : '');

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
      title={`${name}${target ? ` · ${target}` : ''}${done ? ' · yapıldı' : ''}`}
    >
      <span className="flex items-center gap-1">
        {!compact && !plan.allDay && (
          <span className="opacity-90 shrink-0">{formatTimeOfDay(start)}</span>
        )}
        <span className={`truncate ${done ? 'line-through opacity-80' : ''}`}>{name}</span>
        {badge && (
          <span className="ml-auto shrink-0 text-[10px] font-semibold opacity-90 tabular-nums">
            {badge}
          </span>
        )}
      </span>

      {/* Tamamlanma çubuğu — plan olduğunu etkinlikten görsel olarak ayırır. */}
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-black/20" />
      <span
        className="pointer-events-none absolute left-0 bottom-0 h-[2px] bg-white/80 transition-[width] duration-200 ease-out-quart"
        style={{ width: `${done ? 100 : completion}%` }}
      />
    </button>
  );
}

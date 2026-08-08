import type { CalendarStudyPlan, Subject } from '../../types';
import { SESSION_TYPE_SHORT } from '../../types';
import { formatTimeOfDay } from '../../lib/calendar';
import { colorForSubject } from '../../lib/colors';

interface Props {
  plan: CalendarStudyPlan;
  subjectsById: Record<string, Subject>;
  onClick: (plan: CalendarStudyPlan) => void;
  /** Saat etiketini gizler (örn. ay görünümünde compact mod) */
  compact?: boolean;
  /** Zaman ızgarasında kutuyu süreye göre tüm yüksekliğe yayar */
  fill?: boolean;
}

export default function StudyPlanChip({
  plan,
  subjectsById,
  onClick,
  compact = false,
  fill = false,
}: Props) {
  const subject = subjectsById[plan.subjectId];
  const name = subject?.name ?? 'Bilinmeyen ders';
  const bg = plan.color || colorForSubject(subject);
  const start = plan.startsAt.toDate();
  const completion = plan.completion ?? 0;
  const done = completion >= 100;

  // Sağdaki rozet: tamamlanma > 0 ise yüzde / bitti ✓, değilse çalışma türü.
  const badge = done ? '✓' : completion > 0 ? `%${completion}` : SESSION_TYPE_SHORT[plan.type];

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
      title={`${name} · ${SESSION_TYPE_SHORT[plan.type]}${completion ? ` · %${completion} tamamlandı` : ''}`}
    >
      <span className="flex items-center gap-1">
        {!compact && !plan.allDay && (
          <span className="opacity-90 shrink-0">{formatTimeOfDay(start)}</span>
        )}
        <span className={`truncate ${done ? 'line-through opacity-80' : ''}`}>{name}</span>
        <span className="ml-auto shrink-0 text-[10px] font-semibold opacity-90 tabular-nums">
          {badge}
        </span>
      </span>

      {/* Tamamlanma çubuğu — ders programını etkinlikten görsel olarak da ayırır. */}
      <span className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-black/20" />
      <span
        className="pointer-events-none absolute left-0 bottom-0 h-[2px] bg-white/80 transition-[width] duration-200 ease-out-quart"
        style={{ width: `${completion}%` }}
      />
    </button>
  );
}

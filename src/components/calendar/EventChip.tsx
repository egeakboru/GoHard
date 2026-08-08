import type { CalendarEvent, EventTemplate } from '../../types';
import { formatTimeOfDay } from '../../lib/calendar';

interface Props {
  event: CalendarEvent;
  templatesById: Record<string, EventTemplate>;
  onClick: (event: CalendarEvent) => void;
  /** Saat etiketini gizler (örn. ay görünümünde compact mod) */
  compact?: boolean;
  /** Zaman ızgarasında kutuyu süreye göre tüm yüksekliğe yayar */
  fill?: boolean;
}

export default function EventChip({
  event,
  templatesById,
  onClick,
  compact = false,
  fill = false,
}: Props) {
  const template = event.templateId ? templatesById[event.templateId] : undefined;
  // Şablon adı → tek seferlik başlık → son çare.
  const title = template?.name ?? event.title ?? 'Etkinlik';
  const bg = event.color || template?.color || '#2d63d9';
  const start = event.startsAt.toDate();
  const end = event.endsAt.toDate();

  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onClick(event);
      }}
      className={
        'w-full text-left rounded px-2 py-1 text-[13px] font-medium text-white ' +
        'transition-[transform,filter] duration-150 ease-out-quart ' +
        'hover:brightness-110 active:scale-[0.98] ' +
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
        'dark:focus-visible:ring-offset-slate-800 ' +
        (fill ? 'h-full overflow-hidden whitespace-normal break-words leading-tight' : 'truncate')
      }
      style={{ backgroundColor: bg }}
      title={title}
    >
      {!compact && !event.allDay && (
        <span className="opacity-90 mr-1">
          {formatTimeOfDay(start)}
          {fill && `–${formatTimeOfDay(end)}`}
        </span>
      )}
      <span>{title}</span>
    </button>
  );
}

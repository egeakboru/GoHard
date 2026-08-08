import type { CalendarTask } from '../../types';
import { useAuth } from '../../auth/AuthContext';
import { setTaskCompleted } from '../../lib/db';
import { formatTimeOfDay } from '../../lib/calendar';

interface Props {
  task: CalendarTask;
  onClick: (task: CalendarTask) => void;
  compact?: boolean;
}

export default function TaskChip({ task, onClick, compact = false }: Props) {
  const { user } = useAuth();
  const color = task.color ?? '#2d63d9';
  const due = task.dueAt.toDate();
  const hasTime = !(due.getHours() === 0 && due.getMinutes() === 0);

  const onToggle = async (e: React.MouseEvent | React.ChangeEvent) => {
    e.stopPropagation();
    if (!user) return;
    await setTaskCompleted(user.uid, task.id, !task.completed);
  };

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={(e) => {
        e.stopPropagation();
        onClick(task);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.stopPropagation();
          onClick(task);
        }
      }}
      className={
        'w-full flex items-center gap-1.5 rounded px-2 py-1 text-[13px] font-medium border bg-white cursor-pointer ' +
        'transition-[transform,background-color] duration-150 ease-out-quart ' +
        'hover:bg-slate-50 active:scale-[0.98] ' +
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
        'dark:bg-slate-800 dark:border-slate-600 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-800'
      }
      style={{ borderColor: color }}
      title={task.title}
    >
      <input
        type="checkbox"
        checked={task.completed}
        onChange={onToggle}
        onClick={(e) => e.stopPropagation()}
        className="shrink-0 rounded border-slate-300"
        style={{ accentColor: color }}
        aria-label={`${task.title} tamamlandı işaretle`}
      />
      <span
        className={`truncate flex-1 ${
          task.completed ? 'line-through text-slate-400 dark:text-slate-500' : 'dark:text-slate-200'
        }`}
      >
        {!compact && hasTime && (
          <span className="opacity-70 mr-1">{formatTimeOfDay(due)}</span>
        )}
        {task.title}
      </span>
    </div>
  );
}

import { pressable, focusRingNeutral } from '../../lib/ui';
import { formatDateTime, formatDuration } from '../../lib/time';
import { activityColor, formatValue } from '../../lib/activities';
import type { Activity, ActivityLog } from '../../types';

interface Props {
  logs: ActivityLog[];
  activityById: Record<string, Activity>;
  onEdit: (log: ActivityLog) => void;
  onDelete: (log: ActivityLog) => void;
}

const MOODS = ['😞', '🙁', '😐', '🙂', '😄'];

const iconBtn =
  `w-8 h-8 grid place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 ` +
  `${pressable} ${focusRingNeutral} dark:hover:bg-slate-700 dark:hover:text-slate-200 dark:focus-visible:ring-offset-slate-800`;

export default function LogList({ logs, activityById, onEdit, onDelete }: Props) {
  if (logs.length === 0) {
    return (
      <div className="text-sm text-slate-500 py-8 text-center dark:text-slate-400">
        Bu dönemde kayıt yok.
      </div>
    );
  }

  return (
    <ul className="divide-y divide-slate-200 dark:divide-slate-700">
      {logs.map((log) => {
        const activity = activityById[log.activityId];
        const metrics = activity?.metrics ?? [];
        const shown = metrics.filter((m) => log.values?.[m.id] !== undefined);
        return (
          <li key={log.id} className="py-3 flex items-start gap-3">
            <span
              className="w-2.5 h-2.5 rounded-full mt-2 shrink-0"
              style={{ backgroundColor: activityColor(activity) }}
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-baseline gap-2 flex-wrap">
                <span className="font-medium text-slate-900 dark:text-slate-100">
                  {activity?.name ?? 'Silinmiş aktivite'}
                </span>
                {log.durationSec > 0 && (
                  <span className="text-sm text-slate-600 dark:text-slate-300">
                    {formatDuration(log.durationSec)}
                  </span>
                )}
                <span className="text-xs text-slate-400 dark:text-slate-500">
                  {formatDateTime(log.startedAt.toDate())}
                </span>
              </div>

              {(shown.length > 0 || log.effort || log.mood) && (
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-sm text-slate-600 dark:text-slate-300">
                  {shown.map((m) => (
                    <span key={m.id}>
                      <span className="text-slate-400 dark:text-slate-500">{m.label}: </span>
                      {formatValue(m, log.values[m.id])}
                    </span>
                  ))}
                  {log.effort != null && (
                    <span className="text-slate-400 dark:text-slate-500">
                      zorlanma {log.effort}/10
                    </span>
                  )}
                  {log.mood != null && <span>{MOODS[log.mood - 1] ?? ''}</span>}
                </div>
              )}

              {log.note && (
                <div className="mt-1 text-sm text-slate-500 dark:text-slate-400">{log.note}</div>
              )}
            </div>

            <div className="flex shrink-0">
              <button
                type="button"
                onClick={() => onEdit(log)}
                className={iconBtn}
                aria-label="Kaydı düzenle"
                title="Düzenle"
              >
                ✎
              </button>
              <button
                type="button"
                onClick={() => onDelete(log)}
                className={`${iconBtn} hover:text-red-600 dark:hover:text-red-400`}
                aria-label="Kaydı sil"
                title="Sil"
              >
                🗑
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

import { useState } from 'react';
import { pressable, focusRing, focusRingNeutral } from '../../lib/ui';
import { formatTimeOfDay } from '../../lib/calendar';
import { formatMinutes, formatSet, relativeDay, summarizeEntries } from '../../lib/workout';
import type { Workout } from '../../types';

interface Props {
  workouts: Workout[];
  onEdit: (workout: Workout) => void;
  onDelete: (workout: Workout) => void;
}

const PAGE = 10;

const iconBtn =
  `w-8 h-8 grid place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 ` +
  `${pressable} ${focusRingNeutral} dark:hover:bg-slate-700 dark:hover:text-slate-200 dark:focus-visible:ring-offset-slate-800`;

/** Geçmiş antrenmanlar: tek satır özet, dokununca hareket ve setler açılır. */
export default function WorkoutHistoryList({ workouts, onEdit, onDelete }: Props) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  if (workouts.length === 0) {
    return (
      <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">
        Henüz antrenman yok. Bir şablonla başla ya da geçmiş antrenman ekle.
      </p>
    );
  }

  const visible = showAll ? workouts : workouts.slice(0, PAGE);

  return (
    <>
      <ul className="divide-y divide-slate-200 dark:divide-slate-700">
        {visible.map((w) => {
          const date = w.startedAt.toDate();
          const s = summarizeEntries(w.entries ?? []);
          const open = expanded === w.id;
          const parts = [formatMinutes(w.durationSec)];
          if (s.sets > 0) parts.push(`${s.sets} set`);
          if (s.volume > 0) parts.push(`${Math.round(s.volume).toLocaleString('tr-TR')} kg`);
          if (s.cardioSec > 0) parts.push(`${formatMinutes(s.cardioSec)} kardiyo`);

          return (
            <li key={w.id} className="py-3">
              <div className="flex items-start gap-1">
                <button
                  type="button"
                  onClick={() => setExpanded(open ? null : w.id)}
                  aria-expanded={open}
                  className={`flex-1 min-w-0 text-left rounded-lg -mx-1 px-1 py-0.5 ${focusRingNeutral} dark:focus-visible:ring-offset-slate-800`}
                >
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="font-medium text-slate-900 dark:text-slate-100">{w.name}</span>
                    <span className="text-xs text-slate-400 dark:text-slate-500">
                      {relativeDay(date)} · {formatTimeOfDay(date)}
                    </span>
                  </div>
                  <div className="text-sm text-slate-500 dark:text-slate-400">
                    {parts.join(' · ')}
                    <span className="ml-1 text-slate-300 dark:text-slate-600" aria-hidden="true">
                      {open ? '▴' : '▾'}
                    </span>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onEdit(w)}
                  className={iconBtn}
                  aria-label={`${w.name} antrenmanını düzenle`}
                  title="Düzenle"
                >
                  ✎
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(w)}
                  className={`${iconBtn} hover:text-red-600 dark:hover:text-red-400`}
                  aria-label={`${w.name} antrenmanını sil`}
                  title="Sil"
                >
                  🗑
                </button>
              </div>

              {open && (
                <ul className="mt-2 space-y-1 text-sm">
                  {(w.entries ?? []).map((e, i) => (
                    <li key={`${e.exerciseId}-${i}`} className="flex gap-2">
                      <span className="shrink-0 font-medium text-slate-700 dark:text-slate-200">
                        {e.name}
                        {e.extra && (
                          <span className="ml-1 text-[10px] font-medium text-amber-600 dark:text-amber-400">
                            ekstra
                          </span>
                        )}
                      </span>
                      <span className="min-w-0 text-slate-500 dark:text-slate-400">
                        {e.type === 'cardio'
                          ? formatMinutes(e.durationSec ?? 0)
                          : e.sets.map((set) => formatSet(set)).join(', ')}
                      </span>
                    </li>
                  ))}
                  {w.note && (
                    <li className="text-slate-500 italic dark:text-slate-400">{w.note}</li>
                  )}
                </ul>
              )}
            </li>
          );
        })}
      </ul>

      {!showAll && workouts.length > PAGE && (
        <button
          type="button"
          onClick={() => setShowAll(true)}
          className={`w-full py-3 text-sm font-medium text-brand-600 hover:underline rounded ${focusRing} dark:text-brand-400 dark:focus-visible:ring-offset-slate-800`}
        >
          Tümünü göster ({workouts.length})
        </button>
      )}
    </>
  );
}

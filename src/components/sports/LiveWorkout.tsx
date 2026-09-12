import { pressable, focusRing } from '../../lib/ui';
import { sessionProgress, type LastPerformance } from '../../lib/workout';
import ElapsedClock from './ElapsedClock';
import SessionEntries from './SessionEntries';
import type { ActiveWorkout, Exercise, SessionEntry } from '../../types';

interface Props {
  workout: ActiveWorkout;
  library: Exercise[];
  lastByExercise: Record<string, LastPerformance>;
  onEntriesChange: (entries: SessionEntry[]) => void;
  onToggleCardio: (key: string) => void;
  onFinish: () => void;
  onCancel: () => void;
}

/** Canlı antrenman: üstte saat, altında hareketler, en altta "Bitir". */
export default function LiveWorkout({
  workout,
  library,
  lastByExercise,
  onEntriesChange,
  onToggleCardio,
  onFinish,
  onCancel,
}: Props) {
  const { done, total } = sessionProgress(workout.entries);
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);

  return (
    <div className="space-y-4 pb-24 sm:pb-0">
      <section className="relative overflow-hidden rounded-2xl p-5 sm:p-6 text-white bg-gradient-to-br from-brand-500 to-brand-700 shadow-lg shadow-brand-600/25 dark:shadow-none">
        <div className="pointer-events-none absolute -top-16 -right-16 w-56 h-56 rounded-full bg-white/10" />
        <div className="relative">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-xs uppercase tracking-wide text-white/70">Antrenman sürüyor</div>
              <h1 className="text-xl font-bold truncate">{workout.name}</h1>
            </div>
            <button
              type="button"
              onClick={onCancel}
              className={`shrink-0 text-sm text-white/80 hover:text-white hover:bg-white/10 px-3 py-1.5 rounded-lg ${pressable} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white`}
            >
              İptal
            </button>
          </div>

          <ElapsedClock
            startedAt={workout.startedAt}
            className="block mt-2 text-5xl sm:text-6xl font-bold tracking-tight"
          />

          {total > 0 && (
            <div className="mt-3 flex items-center gap-3">
              <div className="flex-1 h-1.5 rounded-full bg-white/20 overflow-hidden">
                <div
                  className="h-full rounded-full bg-white transition-[width] duration-300 ease-out-quart"
                  style={{ width: `${pct}%` }}
                />
              </div>
              <span className="text-xs text-white/80 tabular-nums">
                {done}/{total} tamam
              </span>
            </div>
          )}
        </div>
      </section>

      <SessionEntries
        entries={workout.entries}
        onChange={onEntriesChange}
        library={library}
        lastByExercise={lastByExercise}
        cardio={workout.cardio}
        onToggleCardio={onToggleCardio}
      />

      {/* Mobilde ekranın altına yapışık: uzun listede yukarı kaydırmadan bitirilsin. */}
      <div className="fixed sm:static inset-x-0 bottom-0 z-[5] px-4 py-3 bg-white/95 backdrop-blur border-t border-slate-200 dark:bg-slate-900/95 dark:border-slate-700 sm:p-0 sm:bg-transparent sm:border-0 sm:backdrop-blur-none dark:sm:bg-transparent">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <ElapsedClock
            startedAt={workout.startedAt}
            className="sm:hidden text-sm font-semibold text-slate-600 dark:text-slate-300"
          />
          <button
            type="button"
            onClick={onFinish}
            className={`flex-1 py-3 rounded-xl bg-brand-600 hover:bg-brand-700 text-white font-semibold ${pressable} ${focusRing} dark:focus-visible:ring-offset-slate-900`}
          >
            Antrenmanı bitir
          </button>
        </div>
      </div>
    </div>
  );
}

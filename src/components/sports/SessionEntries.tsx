import { Fragment, useMemo, useState } from 'react';
import { pressable, focusRing, focusRingNeutral } from '../../lib/ui';
import {
  extraEntry,
  formatEntryTarget,
  formatKg,
  formatMinutes,
  formatSet,
  suggestedSet,
  type LastPerformance,
} from '../../lib/workout';
import ElapsedClock from './ElapsedClock';
import ExercisePicker from './ExercisePicker';
import NumField from './NumField';
import type { Exercise, SessionEntry, SessionSet } from '../../types';

interface Props {
  entries: SessionEntry[];
  onChange: (entries: SessionEntry[]) => void;
  /** "+ Ekstra hareket" seçicisinin listesi. */
  library: Exercise[];
  lastByExercise: Record<string, LastPerformance>;
  /** Canlı antrenmanda çalışan kardiyo kronometresi. */
  cardio?: { key: string; startedAt: number } | null;
  /** Verilirse kardiyoda Başlat/Durdur çıkar — yalnızca canlı antrenmanda. */
  onToggleCardio?: (key: string) => void;
}

const CARD =
  'bg-white border border-slate-200 rounded-2xl p-3 sm:p-4 dark:bg-slate-800 dark:border-slate-700';

const BADGE =
  'shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400';

const COL_LABEL =
  'text-[11px] font-medium uppercase tracking-wide text-slate-400 text-center dark:text-slate-500';

const iconBtn =
  `w-8 h-8 grid place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-red-600 ` +
  `${pressable} ${focusRingNeutral} dark:hover:bg-slate-700 dark:hover:text-red-400 dark:focus-visible:ring-offset-slate-800`;

/**
 * Antrenmanın hareket listesi. Canlı antrenman ile "geçmiş antrenman ekle"
 * formu birebir bu bileşeni kullanır — iki akış ayrışmasın diye tek yerde.
 */
export default function SessionEntries({
  entries,
  onChange,
  library,
  lastByExercise,
  cardio,
  onToggleCardio,
}: Props) {
  const [pickerOpen, setPickerOpen] = useState(false);
  const weightedById = useMemo(
    () => new Map(library.map((e) => [e.id, e.weighted])),
    [library],
  );

  const keyOf = (e: SessionEntry) => e.key ?? e.exerciseId;
  const replace = (key: string, next: SessionEntry) =>
    onChange(entries.map((e) => (keyOf(e) === key ? next : e)));
  const remove = (key: string) => onChange(entries.filter((e) => keyOf(e) !== key));

  return (
    <div className="space-y-3">
      {entries.length === 0 && (
        <p className="text-sm text-slate-500 text-center py-4 dark:text-slate-400">
          Henüz hareket yok — aşağıdan ekle.
        </p>
      )}

      {entries.map((entry) => {
        const key = keyOf(entry);
        const last = lastByExercise[entry.exerciseId];
        const onRemove = entry.extra ? () => remove(key) : undefined;
        if (entry.type === 'cardio') {
          const running = cardio?.key === key;
          return (
            <CardioCard
              key={key}
              entry={entry}
              last={last}
              running={running}
              runningStartedAt={running ? cardio!.startedAt : null}
              onToggle={onToggleCardio ? () => onToggleCardio(key) : undefined}
              onChange={(next) => replace(key, next)}
              onRemove={onRemove}
            />
          );
        }
        // Kilo alanı: girişte kayıtlıysa o, yoksa egzersiz tanımı, o da yoksa açık.
        const weighted = entry.weighted ?? weightedById.get(entry.exerciseId) ?? true;
        return (
          <StrengthCard
            key={key}
            entry={entry}
            weighted={weighted}
            last={last}
            onChange={(next) => replace(key, next)}
            onRemove={onRemove}
          />
        );
      })}

      <button
        type="button"
        onClick={() => setPickerOpen(true)}
        className={`w-full py-3 rounded-2xl border border-dashed border-slate-300 text-sm font-medium text-slate-600 hover:bg-white ${pressable} ${focusRing} dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-800`}
      >
        + Ekstra hareket ekle
        <span className="block text-xs font-normal text-slate-400 dark:text-slate-500">
          Şablona yazılmaz, yalnızca bu antrenmana
        </span>
      </button>

      <ExercisePicker
        open={pickerOpen}
        exercises={library}
        usedIds={entries.map((e) => e.exerciseId)}
        onPick={(ex) => onChange([...entries, extraEntry(ex)])}
        onClose={() => setPickerOpen(false)}
        title="Ekstra hareket"
      />
    </div>
  );
}

function EntryHeader({
  entry,
  badge,
  target,
  lastText,
  onRemove,
}: {
  entry: SessionEntry;
  badge?: string;
  target: string;
  lastText: string;
  onRemove?: () => void;
}) {
  return (
    <div className="flex items-start gap-2">
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <h3 className="font-semibold text-slate-900 truncate dark:text-slate-100">
            {entry.name}
          </h3>
          {badge && <span className={BADGE}>{badge}</span>}
          {entry.extra && (
            <span className="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-100 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300">
              ekstra
            </span>
          )}
        </div>
        {(target || lastText) && (
          <div className="mt-0.5 flex flex-wrap gap-x-3 text-xs text-slate-500 dark:text-slate-400">
            {target && <span>Hedef: {target}</span>}
            {lastText && <span>Son: {lastText}</span>}
          </div>
        )}
      </div>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className={iconBtn}
          aria-label={`${entry.name} hareketini çıkar`}
        >
          ×
        </button>
      )}
    </div>
  );
}

function StrengthCard({
  entry,
  weighted,
  last,
  onChange,
  onRemove,
}: {
  entry: SessionEntry;
  weighted: boolean;
  last?: LastPerformance;
  onChange: (next: SessionEntry) => void;
  onRemove?: () => void;
}) {
  const cols = weighted
    ? 'grid-cols-[1.5rem_minmax(0,1fr)_minmax(0,1fr)_2.5rem]'
    : 'grid-cols-[1.5rem_minmax(0,1fr)_2.5rem]';

  const setAt = (i: number, next: SessionSet) =>
    onChange({ ...entry, sets: entry.sets.map((s, j) => (j === i ? next : s)) });

  return (
    <div className={CARD}>
      <EntryHeader
        entry={entry}
        target={formatEntryTarget(entry)}
        lastText={last?.best ? formatSet(last.best) : ''}
        onRemove={onRemove}
      />

      <div className={`mt-3 grid ${cols} gap-2 items-center`}>
        <span />
        <span className={COL_LABEL}>Tekrar</span>
        {weighted && <span className={COL_LABEL}>Kg</span>}
        <span />

        {entry.sets.map((set, i) => {
          // Boş kutudaki silik ipucu ile ✓'nin yazacağı değer aynı kaynaktan gelir.
          const sug = suggestedSet({ ...entry, weighted }, i, last);
          const done = (set.reps ?? 0) > 0;
          const canFill = (sug.reps ?? 0) > 0;
          const onCheck = () => {
            if (done) {
              setAt(i, {});
              return;
            }
            setAt(i, {
              reps: set.reps || sug.reps,
              weight: weighted ? set.weight || sug.weight : undefined,
            });
          };
          return (
            <Fragment key={i}>
              <span className="text-xs text-slate-400 text-center tabular-nums dark:text-slate-500">
                {i + 1}
              </span>
              <NumField
                value={set.reps}
                onChange={(v) => setAt(i, { ...set, reps: v })}
                placeholder={sug.reps ? String(sug.reps) : '–'}
                ariaLabel={`${entry.name} ${i + 1}. set tekrar`}
              />
              {weighted && (
                <NumField
                  decimal
                  value={set.weight}
                  onChange={(v) => setAt(i, { ...set, weight: v })}
                  placeholder={sug.weight ? formatKg(sug.weight) : '–'}
                  ariaLabel={`${entry.name} ${i + 1}. set kilo`}
                />
              )}
              <button
                type="button"
                onClick={onCheck}
                disabled={!done && !canFill}
                aria-pressed={done}
                aria-label={
                  done
                    ? `${i + 1}. seti temizle`
                    : `${i + 1}. seti hedefteki gibi yaptım`
                }
                title={done ? 'Temizle' : 'Hedefteki gibi yaptım'}
                className={`h-10 w-10 grid place-items-center rounded-lg border text-base font-semibold disabled:opacity-30 ${pressable} ${focusRing} dark:focus-visible:ring-offset-slate-800 ${
                  done
                    ? 'bg-emerald-500 border-emerald-500 text-white'
                    : 'border-slate-300 text-slate-400 hover:border-emerald-400 hover:text-emerald-600 dark:border-slate-600 dark:text-slate-500'
                }`}
              >
                ✓
              </button>
            </Fragment>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onChange({ ...entry, sets: [...entry.sets, {}] })}
        className={`mt-2 text-sm font-medium text-brand-600 hover:underline rounded px-1 ${focusRing} dark:text-brand-400 dark:focus-visible:ring-offset-slate-800`}
      >
        + Set
      </button>
    </div>
  );
}

function CardioCard({
  entry,
  last,
  running,
  runningStartedAt,
  onToggle,
  onChange,
  onRemove,
}: {
  entry: SessionEntry;
  last?: LastPerformance;
  running: boolean;
  runningStartedAt: number | null;
  onToggle?: () => void;
  onChange: (next: SessionEntry) => void;
  onRemove?: () => void;
}) {
  const minutes =
    entry.durationSec != null && entry.durationSec > 0
      ? Math.round(entry.durationSec / 60)
      : undefined;

  return (
    <div className={CARD}>
      <EntryHeader
        entry={entry}
        badge="kardiyo"
        target={formatEntryTarget(entry)}
        lastText={last?.durationSec ? formatMinutes(last.durationSec) : ''}
        onRemove={onRemove}
      />

      <div className="mt-3 flex items-center gap-3 flex-wrap">
        {onToggle && (
          <>
            <ElapsedClock
              startedAt={runningStartedAt}
              baseSec={entry.durationSec ?? 0}
              className="text-2xl font-semibold text-slate-900 dark:text-slate-100"
            />
            <button
              type="button"
              onClick={onToggle}
              className={`px-4 py-2 rounded-lg text-sm font-medium ${pressable} ${focusRing} dark:focus-visible:ring-offset-slate-800 ${
                running
                  ? 'bg-slate-900 text-white hover:bg-slate-700 dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-emerald-500 text-white hover:bg-emerald-600'
              }`}
            >
              {running ? 'Durdur' : entry.durationSec ? 'Devam et' : 'Başlat'}
            </button>
          </>
        )}
        <div
          className={`flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300 ${
            onToggle ? 'ml-auto' : ''
          }`}
        >
          {!onToggle && <span>Süre</span>}
          <div className="w-20">
            <NumField
              value={minutes}
              onChange={(v) =>
                onChange({ ...entry, durationSec: v != null ? Math.round(v * 60) : undefined })
              }
              placeholder={entry.targetMinutes ? String(entry.targetMinutes) : '–'}
              ariaLabel={`${entry.name} süre (dakika)`}
              disabled={running}
            />
          </div>
          <span>dk</span>
        </div>
      </div>
    </div>
  );
}

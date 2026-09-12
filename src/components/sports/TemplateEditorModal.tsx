import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import {
  addWorkoutTemplate,
  deleteWorkoutTemplate,
  updateWorkoutTemplate,
} from '../../lib/db';
import {
  inputBase,
  pressable,
  focusRing,
  focusRingNeutral,
  CLOSE_BTN,
  DANGER_BTN,
  GHOST_BTN,
  PRIMARY_BTN,
} from '../../lib/ui';
import { useModalMount } from '../calendar/useModalMount';
import { itemFromExercise } from '../../lib/workout';
import { STARTER_TEMPLATES, starterItems, suggestExercises } from '../../lib/workoutTemplates';
import ExercisePicker from './ExercisePicker';
import NumField from './NumField';
import type { Exercise, TemplateItem, WorkoutTemplate } from '../../types';

interface Props {
  open: boolean;
  editing?: WorkoutTemplate | null;
  library: Exercise[];
  onClose: () => void;
}

const CHIP_BTN =
  `px-3 py-1.5 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-50 ${pressable} ${focusRing} ` +
  'dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-800';

const LABEL = 'block text-[11px] font-medium text-slate-500 mb-1 dark:text-slate-400';

const iconBtn =
  `w-8 h-8 grid place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 ` +
  `disabled:opacity-30 disabled:hover:bg-transparent ${pressable} ${focusRingNeutral} ` +
  'dark:hover:bg-slate-600 dark:hover:text-slate-100 dark:focus-visible:ring-offset-slate-800';

const stepBtn =
  `w-9 h-10 grid place-items-center rounded-lg border border-slate-300 text-slate-600 hover:bg-slate-50 select-none ${pressable} ${focusRingNeutral} ` +
  'dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-600 dark:focus-visible:ring-offset-slate-800';

/**
 * Antrenman şablonu: ad + hareketler (set, isteğe bağlı tekrar/kilo hedefi;
 * kardiyoda süre hedefi). Boş başlamasın diye hazır başlangıçlar ve adına
 * göre hareket önerileri gelir.
 */
export default function TemplateEditorModal({ open, editing, library, onClose }: Props) {
  const { user } = useAuth();
  const mounted = useModalMount(open);

  const [name, setName] = useState('');
  const [items, setItems] = useState<TemplateItem[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName(editing?.name ?? '');
    setItems(editing?.items ?? []);
    setPickerOpen(false);
    setBusy(false);
    setError(null);
  }, [open, editing]);

  const suggestions = useMemo(
    () => suggestExercises(name, items, library),
    [name, items, library],
  );
  const weightedById = useMemo(
    () => new Map(library.map((e) => [e.id, e.weighted])),
    [library],
  );

  if (!open) return null;

  const addExercise = (ex: Exercise) =>
    setItems((prev) =>
      prev.some((i) => i.exerciseId === ex.id) ? prev : [...prev, itemFromExercise(ex)],
    );

  const patch = (index: number, next: Partial<TemplateItem>) =>
    setItems((prev) => prev.map((it, i) => (i === index ? { ...it, ...next } : it)));

  const move = (index: number, delta: number) =>
    setItems((prev) => {
      const target = index + delta;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });

  const remove = (index: number) => setItems((prev) => prev.filter((_, i) => i !== index));

  const onSubmit = async () => {
    if (!user) return;
    if (!name.trim()) return setError('Şablona bir ad ver (ör. Leg Day).');
    if (items.length === 0) return setError('En az bir hareket ekle.');
    setBusy(true);
    setError(null);
    try {
      const input = { name, items };
      if (editing) await updateWorkoutTemplate(user.uid, editing.id, input);
      else await addWorkoutTemplate(user.uid, input);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilemedi.');
      setBusy(false);
    }
  };

  const onDelete = async () => {
    if (!user || !editing) return;
    if (!window.confirm(`"${editing.name}" şablonu silinsin mi? Geçmiş antrenmanlar etkilenmez.`)) {
      return;
    }
    setBusy(true);
    try {
      await deleteWorkoutTemplate(user.uid, editing.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Silinemedi.');
      setBusy(false);
    }
  };

  return (
    <>
      <div
        className={
          'fixed inset-0 z-30 bg-black/40 flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto ' +
          `transition-opacity duration-150 ease-out-quart ${mounted ? 'opacity-100' : 'opacity-0'}`
        }
        onClick={onClose}
      >
        <div
          className={
            'bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-2xl my-4 max-h-[92vh] flex flex-col origin-center ' +
            'transition-[transform,opacity] duration-200 ease-out-quart ' +
            (mounted ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.97]')
          }
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-label={editing ? 'Şablonu düzenle' : 'Yeni antrenman şablonu'}
        >
          <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700">
            <h2 className="font-semibold text-slate-900 dark:text-slate-100">
              {editing ? 'Şablonu düzenle' : 'Yeni antrenman şablonu'}
            </h2>
            <button type="button" onClick={onClose} className={CLOSE_BTN} aria-label="Kapat">
              ✕
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-200">
              Şablon adı
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Leg Day, Push, Üst vücut…"
                className={`${inputBase} mt-1`}
              />
            </label>

            {!editing && items.length === 0 && (
              <div>
                <div className="text-sm font-medium text-slate-700 mb-2 dark:text-slate-200">
                  Hazır başlangıç
                </div>
                <div className="flex flex-wrap gap-2">
                  {STARTER_TEMPLATES.map((st) => (
                    <button
                      key={st.key}
                      type="button"
                      onClick={() => {
                        if (!name.trim()) setName(st.name);
                        setItems(starterItems(st));
                      }}
                      className={CHIP_BTN}
                    >
                      {st.name}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-slate-500 mt-2 dark:text-slate-400">
                  Seçince hareketler gelir; set, tekrar ve kilo hedeflerini değiştirebilirsin.
                </p>
              </div>
            )}

            <div>
              <div className="flex items-baseline justify-between mb-2">
                <div className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Hareketler
                </div>
                {items.length > 0 && (
                  <div className="text-xs text-slate-500 dark:text-slate-400">
                    {items.length} hareket
                  </div>
                )}
              </div>

              {items.length > 0 && (
                <ul className="space-y-2 mb-3">
                  {items.map((item, i) => {
                    const weighted = item.weighted ?? weightedById.get(item.exerciseId) ?? true;
                    return (
                      <li
                        key={item.exerciseId}
                        className="rounded-xl border border-slate-200 p-3 dark:border-slate-600 dark:bg-slate-700/30"
                      >
                        <div className="flex items-center gap-1">
                          <span className="flex-1 min-w-0 font-medium text-slate-900 truncate dark:text-slate-100">
                            {item.name}
                          </span>
                          {item.type === 'cardio' && (
                            <span className="shrink-0 text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400">
                              kardiyo
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => move(i, -1)}
                            disabled={i === 0}
                            className={iconBtn}
                            aria-label={`${item.name} yukarı taşı`}
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            onClick={() => move(i, 1)}
                            disabled={i === items.length - 1}
                            className={iconBtn}
                            aria-label={`${item.name} aşağı taşı`}
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            onClick={() => remove(i)}
                            className={`${iconBtn} hover:text-red-600 dark:hover:text-red-400`}
                            aria-label={`${item.name} çıkar`}
                          >
                            ×
                          </button>
                        </div>

                        {item.type === 'cardio' ? (
                          <div className="mt-2 flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                            <span>Süre hedefi</span>
                            <div className="w-20">
                              <NumField
                                value={item.targetMinutes}
                                onChange={(v) => patch(i, { targetMinutes: v })}
                                placeholder="–"
                                ariaLabel={`${item.name} süre hedefi (dakika)`}
                              />
                            </div>
                            <span>dk</span>
                          </div>
                        ) : (
                          <div
                            className={`mt-2 grid ${weighted ? 'grid-cols-3' : 'grid-cols-2'} gap-2`}
                          >
                            <div>
                              <span className={LABEL}>Set</span>
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => patch(i, { sets: Math.max(1, (item.sets ?? 3) - 1) })}
                                  className={stepBtn}
                                  aria-label={`${item.name} set azalt`}
                                >
                                  −
                                </button>
                                <span className="flex-1 text-center font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                  {item.sets ?? 3}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => patch(i, { sets: Math.min(20, (item.sets ?? 3) + 1) })}
                                  className={stepBtn}
                                  aria-label={`${item.name} set artır`}
                                >
                                  +
                                </button>
                              </div>
                            </div>
                            <div>
                              <span className={LABEL}>Tekrar hedefi</span>
                              <NumField
                                value={item.targetReps}
                                onChange={(v) => patch(i, { targetReps: v })}
                                placeholder="–"
                                ariaLabel={`${item.name} tekrar hedefi`}
                              />
                            </div>
                            {weighted && (
                              <div>
                                <span className={LABEL}>Kilo hedefi</span>
                                <NumField
                                  decimal
                                  value={item.targetWeight}
                                  onChange={(v) => patch(i, { targetWeight: v })}
                                  placeholder="–"
                                  ariaLabel={`${item.name} kilo hedefi`}
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              <button
                type="button"
                onClick={() => setPickerOpen(true)}
                className={`w-full py-2.5 rounded-lg border border-dashed border-slate-300 text-sm font-medium text-slate-600 hover:bg-slate-50 ${pressable} ${focusRing} dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-800`}
              >
                + Hareket ekle
              </button>
            </div>

            {suggestions.length > 0 && (
              <div>
                <div className="text-sm font-medium text-slate-700 mb-2 dark:text-slate-200">
                  Öneriler
                </div>
                <div className="flex flex-wrap gap-2">
                  {suggestions.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      onClick={() => addExercise(ex)}
                      className={CHIP_BTN}
                    >
                      + {ex.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {error && (
              <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 px-5 py-4 border-t border-slate-200 dark:border-slate-700">
            <div>
              {editing && (
                <button type="button" onClick={onDelete} disabled={busy} className={DANGER_BTN}>
                  Sil
                </button>
              )}
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={onClose} className={GHOST_BTN}>
                Vazgeç
              </button>
              <button type="button" onClick={onSubmit} disabled={busy} className={PRIMARY_BTN}>
                {busy ? 'Kaydediliyor…' : 'Kaydet'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Seçici modalın DIŞINDA: arka planına tıklamak alttaki editörü de kapatmasın. */}
      <ExercisePicker
        open={pickerOpen}
        exercises={library}
        usedIds={items.map((i) => i.exerciseId)}
        onPick={addExercise}
        onClose={() => setPickerOpen(false)}
        stayOpen
        title="Şablona hareket ekle"
      />
    </>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { addExercise } from '../../lib/db';
import {
  inputBase,
  pressable,
  focusRing,
  focusRingNeutral,
  CLOSE_BTN,
  GHOST_BTN,
  PRIMARY_BTN,
} from '../../lib/ui';
import { useModalMount } from '../calendar/useModalMount';
import { groupExercises, matchesQuery } from '../../lib/workout';
import {
  MUSCLE_GROUPS,
  MUSCLE_GROUP_LABEL,
  exerciseTypeOf,
  type Exercise,
  type MuscleGroup,
} from '../../types';

interface Props {
  open: boolean;
  exercises: Exercise[];
  /** Zaten eklenmiş hareketler — "eklendi" olarak görünür, tekrar eklenmez. */
  usedIds?: string[];
  onPick: (exercise: Exercise) => void;
  onClose: () => void;
  /**
   * Şablon kurarken art arda birkaç hareket seçilir → açık kalır.
   * Antrenmanda tek ekstra hareket eklenir → seçince kapanır.
   */
  stayOpen?: boolean;
  title?: string;
}

const chip = (active: boolean) =>
  `px-3 py-1.5 rounded-full border text-xs font-medium whitespace-nowrap ${pressable} ${focusRingNeutral} ` +
  'dark:focus-visible:ring-offset-slate-800 ' +
  (active
    ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50 ' +
      'dark:bg-slate-700 dark:text-slate-300 dark:border-slate-600 dark:hover:bg-slate-600');

const BADGE =
  'text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400';

/** Hareket seçimi: ara → dokun → eklendi. Tek dokunuş, ekstra onay yok. */
export default function ExercisePicker({
  open,
  exercises,
  usedIds = [],
  onPick,
  onClose,
  stayOpen = false,
  title = 'Hareket ekle',
}: Props) {
  const { user } = useAuth();
  const mounted = useModalMount(open);
  const searchRef = useRef<HTMLInputElement>(null);

  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<MuscleGroup | 'all'>('all');
  const [added, setAdded] = useState(0);

  // Listede yoksa satır içinde eklenir; ayrı sayfaya göndermek akışı böler.
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newGroup, setNewGroup] = useState<MuscleGroup>('chest');
  const [newWeighted, setNewWeighted] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setGroup('all');
    setAdded(0);
    setCreating(false);
    setNewName('');
    setError(null);
    setBusy(false);
    // Aramaya yalnızca geniş ekranda odaklan: mobilde klavye açılınca listeyi örter.
    if (window.matchMedia('(min-width: 640px)').matches) {
      const t = setTimeout(() => searchRef.current?.focus(), 60);
      return () => clearTimeout(t);
    }
  }, [open]);

  const filtered = useMemo(() => {
    let list = exercises;
    if (group !== 'all') list = list.filter((e) => e.group === group);
    if (query.trim()) list = list.filter((e) => matchesQuery(e.name, query));
    return list;
  }, [exercises, group, query]);

  const sections = useMemo(() => groupExercises(filtered), [filtered]);
  const usedSet = useMemo(() => new Set(usedIds), [usedIds]);

  if (!open) return null;

  const pick = (ex: Exercise) => {
    if (usedSet.has(ex.id)) return;
    onPick(ex);
    if (stayOpen) setAdded((n) => n + 1);
    else onClose();
  };

  const startCreate = () => {
    setNewName(query.trim());
    setNewGroup(group === 'all' ? 'chest' : group);
    setNewWeighted(true);
    setError(null);
    setCreating(true);
  };

  const onCreate = async () => {
    if (!user) return;
    if (!newName.trim()) return setError('Egzersiz adı gir.');
    setBusy(true);
    setError(null);
    try {
      const weighted = exerciseTypeOf(newGroup) === 'cardio' ? false : newWeighted;
      const name = newName.trim();
      const ref = await addExercise(user.uid, { name, group: newGroup, weighted });
      setCreating(false);
      setNewName('');
      // Yeni egzersiz anında eklenir; listede yeniden aramak gerekmez.
      pick({ id: ref.id, name, group: newGroup, weighted });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eklenemedi.');
    } finally {
      setBusy(false);
    }
  };

  const newIsCardio = exerciseTypeOf(newGroup) === 'cardio';

  return (
    <div
      className={
        'fixed inset-0 z-40 bg-black/40 flex items-end sm:items-center justify-center p-0 sm:p-4 ' +
        `transition-opacity duration-150 ease-out-quart ${mounted ? 'opacity-100' : 'opacity-0'}`
      }
      onClick={onClose}
    >
      <div
        className={
          'bg-white dark:bg-slate-800 w-full max-w-lg rounded-t-2xl sm:rounded-2xl shadow-xl ' +
          'max-h-[88vh] sm:max-h-[85vh] flex flex-col ' +
          'transition-[transform,opacity] duration-200 ease-out-quart ' +
          (mounted ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4')
        }
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-700">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">
            {creating ? 'Yeni egzersiz' : title}
          </h2>
          <button type="button" onClick={onClose} className={CLOSE_BTN} aria-label="Kapat">
            ✕
          </button>
        </div>

        {creating ? (
          <div className="px-4 py-4 space-y-3 overflow-y-auto">
            <label className="block text-sm text-slate-700 dark:text-slate-200">
              Egzersiz adı
              <input
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ör. Kettlebell Swing"
                autoFocus
                className={`${inputBase} mt-1`}
              />
            </label>

            <div>
              <div className="text-sm text-slate-700 mb-1 dark:text-slate-200">Kas grubu</div>
              <div className="flex flex-wrap gap-1.5">
                {MUSCLE_GROUPS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setNewGroup(g)}
                    className={chip(newGroup === g)}
                  >
                    {MUSCLE_GROUP_LABEL[g]}
                  </button>
                ))}
              </div>
            </div>

            {newIsCardio ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Kardiyo hareketlerinde yalnızca süre tutulur.
              </p>
            ) : (
              <label className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={newWeighted}
                  onChange={(e) => setNewWeighted(e.target.checked)}
                  className="mt-1 rounded"
                />
                <span>
                  Ağırlık girilir
                  <span className="block text-xs text-slate-500 dark:text-slate-400">
                    Kapalıysa vücut ağırlığı hareketi sayılır; yalnızca tekrar girilir.
                  </span>
                </span>
              </label>
            )}

            {error && (
              <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setCreating(false)} className={GHOST_BTN}>
                Geri
              </button>
              <button type="button" onClick={onCreate} disabled={busy} className={PRIMARY_BTN}>
                {busy ? 'Ekleniyor…' : 'Ekle'}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="px-4 pt-3 pb-2 space-y-2 border-b border-slate-200 dark:border-slate-700">
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Hareket ara…"
                className={inputBase}
              />
              <div className="flex gap-1.5 overflow-x-auto pb-1 -mx-1 px-1">
                <button
                  type="button"
                  onClick={() => setGroup('all')}
                  className={chip(group === 'all')}
                >
                  Tümü
                </button>
                {MUSCLE_GROUPS.map((g) => (
                  <button
                    key={g}
                    type="button"
                    onClick={() => setGroup(g)}
                    className={chip(group === g)}
                  >
                    {MUSCLE_GROUP_LABEL[g]}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-2 py-2">
              {sections.length === 0 ? (
                <div className="px-2 py-8 text-center">
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    {query.trim() ? `"${query.trim()}" bulunamadı.` : 'Bu grupta hareket yok.'}
                  </p>
                  <button type="button" onClick={startCreate} className={`${PRIMARY_BTN} mt-3`}>
                    {query.trim() ? `"${query.trim()}" olarak ekle` : 'Yeni egzersiz ekle'}
                  </button>
                </div>
              ) : (
                sections.map((section) => (
                  <div key={section.group} className="mb-2">
                    <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500">
                      {section.label}
                    </div>
                    <ul>
                      {section.items.map((ex) => {
                        const used = usedSet.has(ex.id);
                        const cardio = exerciseTypeOf(ex.group) === 'cardio';
                        return (
                          <li key={ex.id}>
                            <button
                              type="button"
                              onClick={() => pick(ex)}
                              disabled={used}
                              className={`w-full text-left px-3 py-2.5 rounded-lg flex items-center gap-2 ${pressable} ${focusRingNeutral} dark:focus-visible:ring-offset-slate-800 ${
                                used
                                  ? 'text-slate-400 cursor-default dark:text-slate-500'
                                  : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-700'
                              }`}
                            >
                              <span className="flex-1 truncate">{ex.name}</span>
                              {cardio && <span className={BADGE}>süre</span>}
                              {!cardio && !ex.weighted && <span className={BADGE}>vücut</span>}
                              {used ? (
                                <span className="text-xs text-emerald-600 dark:text-emerald-400">
                                  eklendi ✓
                                </span>
                              ) : (
                                <span className="text-slate-300 dark:text-slate-600" aria-hidden="true">
                                  +
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-slate-200 px-4 py-3 space-y-2 dark:border-slate-700">
              <button
                type="button"
                onClick={startCreate}
                className={`text-sm text-brand-600 hover:underline rounded ${focusRing} dark:text-brand-400 dark:focus-visible:ring-offset-slate-800`}
              >
                + Listede yok, yeni egzersiz ekle
              </button>
              {stayOpen && (
                <button type="button" onClick={onClose} className={`${PRIMARY_BTN} w-full`}>
                  {added > 0 ? `Tamam · ${added} hareket eklendi` : 'Tamam'}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { addExercise, deleteExercise, updateExercise } from '../../lib/db';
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
import { EXERCISE_CATALOG } from '../../lib/exerciseCatalog';
import {
  MUSCLE_GROUPS,
  MUSCLE_GROUP_LABEL,
  exerciseTypeOf,
  type Exercise,
  type MuscleGroup,
} from '../../types';

interface Props {
  open: boolean;
  /** Yalnızca kullanıcının eklediği egzersizler — hazır katalog düzenlenemez. */
  custom: Exercise[];
  onClose: () => void;
}

const chip = (active: boolean) =>
  `px-3 py-1.5 rounded-full border text-xs font-medium whitespace-nowrap ${pressable} ${focusRingNeutral} ` +
  'dark:focus-visible:ring-offset-slate-800 ' +
  (active
    ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100'
    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50 ' +
      'dark:bg-slate-700 dark:text-slate-300 dark:border-slate-600 dark:hover:bg-slate-600');

const iconBtn =
  `w-8 h-8 grid place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 ` +
  `${pressable} ${focusRingNeutral} dark:hover:bg-slate-700 dark:hover:text-slate-100 dark:focus-visible:ring-offset-slate-800`;

/**
 * Kendi egzersizlerini yönetme. Hazır katalog koda gömülü ve herkeste aynı;
 * burada yalnızca kaç hareket geldiği bilgi olarak yazar.
 */
export default function ExerciseManagerModal({ open, custom, onClose }: Props) {
  const { user } = useAuth();
  const mounted = useModalMount(open);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [group, setGroup] = useState<MuscleGroup>('chest');
  const [weighted, setWeighted] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = () => {
    setEditingId(null);
    setName('');
    setGroup('chest');
    setWeighted(true);
  };

  useEffect(() => {
    if (!open) return;
    reset();
    setError(null);
    setBusy(false);
  }, [open]);

  if (!open) return null;

  const isCardio = exerciseTypeOf(group) === 'cardio';

  const startEdit = (ex: Exercise) => {
    setEditingId(ex.id);
    setName(ex.name);
    setGroup(ex.group);
    setWeighted(ex.weighted);
    setError(null);
  };

  const onSubmit = async () => {
    if (!user) return;
    if (!name.trim()) return setError('Egzersiz adı gir.');
    setBusy(true);
    setError(null);
    try {
      const input = { name, group, weighted: isCardio ? false : weighted };
      if (editingId) await updateExercise(user.uid, editingId, input);
      else await addExercise(user.uid, input);
      reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  };

  // Şablonlar ve antrenmanlar hareket adını kendi içinde taşıdığı için silme
  // eski kayıtları bozmaz — sadece seçici listesinden kalkar.
  const onDelete = async (ex: Exercise) => {
    if (!user) return;
    if (!window.confirm(`"${ex.name}" listeden silinsin mi? Geçmiş antrenmanlar etkilenmez.`)) {
      return;
    }
    try {
      await deleteExercise(user.uid, ex.id);
      if (editingId === ex.id) reset();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Silinemedi.');
    }
  };

  return (
    <div
      className={
        'fixed inset-0 z-30 bg-black/40 flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto ' +
        `transition-opacity duration-150 ease-out-quart ${mounted ? 'opacity-100' : 'opacity-0'}`
      }
      onClick={onClose}
    >
      <div
        className={
          'bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-lg my-4 max-h-[92vh] flex flex-col origin-center ' +
          'transition-[transform,opacity] duration-200 ease-out-quart ' +
          (mounted ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.97]')
        }
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Egzersizler"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">Egzersizler</h2>
          <button type="button" onClick={onClose} className={CLOSE_BTN} aria-label="Kapat">
            ✕
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {EXERCISE_CATALOG.length} hazır hareket zaten listede. Buraya yalnızca kendi
            eklediklerin gelir; hepsini hareket seçicide birlikte görürsün.
          </p>

          <div className="rounded-xl border border-slate-200 p-3 space-y-3 dark:border-slate-600 dark:bg-slate-700/30">
            <div className="text-sm font-medium text-slate-700 dark:text-slate-200">
              {editingId ? 'Egzersizi düzenle' : 'Yeni egzersiz'}
            </div>

            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ör. Kettlebell Swing"
              className={inputBase}
            />

            <div className="flex flex-wrap gap-1.5">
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

            {isCardio ? (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Kardiyo: antrenmanda yalnızca süre tutulur.
              </p>
            ) : (
              <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={weighted}
                  onChange={(e) => setWeighted(e.target.checked)}
                  className="rounded"
                />
                Ağırlık girilir
              </label>
            )}

            {error && (
              <p className="text-sm text-red-600 dark:text-red-400" role="alert">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2">
              {editingId && (
                <button type="button" onClick={reset} className={GHOST_BTN}>
                  Vazgeç
                </button>
              )}
              <button type="button" onClick={onSubmit} disabled={busy} className={PRIMARY_BTN}>
                {busy ? 'Kaydediliyor…' : editingId ? 'Kaydet' : 'Ekle'}
              </button>
            </div>
          </div>

          <div>
            <div className="text-sm font-medium text-slate-700 mb-2 dark:text-slate-200">
              Kendi egzersizlerin ({custom.length})
            </div>
            {custom.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Henüz kendi egzersizini eklemedin.
              </p>
            ) : (
              <ul className="divide-y divide-slate-200 dark:divide-slate-700">
                {custom.map((ex) => (
                  <li key={ex.id} className="py-2 flex items-center gap-2">
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate dark:text-slate-100">
                        {ex.name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {MUSCLE_GROUP_LABEL[ex.group]}
                        {exerciseTypeOf(ex.group) === 'cardio'
                          ? ' · süre'
                          : !ex.weighted && ' · vücut ağırlığı'}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => startEdit(ex)}
                      className={iconBtn}
                      aria-label={`${ex.name} düzenle`}
                    >
                      ✎
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(ex)}
                      className={`${iconBtn} hover:text-red-600 dark:hover:text-red-400`}
                      aria-label={`${ex.name} sil`}
                    >
                      🗑
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <div className="flex justify-end px-5 py-4 border-t border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-100 ${pressable} ${focusRing} dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-800`}
          >
            Kapat
          </button>
        </div>
      </div>
    </div>
  );
}

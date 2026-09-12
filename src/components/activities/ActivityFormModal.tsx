import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import {
  addActivity,
  deleteActivity,
  setActivityArchived,
  updateActivity,
} from '../../lib/db';
import {
  inputBase,
  CLOSE_BTN,
  DANGER_BTN,
  GHOST_BTN,
  PRIMARY_BTN,
} from '../../lib/ui';
import { paletteAt } from '../../lib/colors';
import { useModalMount } from '../calendar/useModalMount';
import ColorPicker from '../ColorPicker';
import MetricEditor from './MetricEditor';
import {
  type Activity,
  type ActivityCategory,
  type ActivityMetric,
} from '../../types';

interface Props {
  open: boolean;
  editing?: Activity | null;
  /** Hangi sayfadan açıldıysa o kategori ön seçili gelir. */
  defaultCategory?: ActivityCategory;
  /** Yeni aktivitede varsayılan renk için mevcut aktivite sayısı. */
  colorSeed?: number;
  onClose: () => void;
}

// Form artık yalnızca Hobi sayfasından açılıyor; metinler kategoriye göre.
const COPY: Record<
  ActivityCategory,
  { add: string; edit: string; name: string; placeholder: string }
> = {
  hobby: {
    add: 'Yeni hobi',
    edit: 'Hobiyi düzenle',
    name: 'Hobi adı',
    placeholder: 'Gitar, Kitap, Çizim…',
  },
  sport: {
    add: 'Yeni aktivite',
    edit: 'Aktiviteyi düzenle',
    name: 'Aktivite adı',
    placeholder: 'Koşu, Yüzme…',
  },
};

export default function ActivityFormModal({
  open,
  editing,
  defaultCategory = 'hobby',
  colorSeed = 0,
  onClose,
}: Props) {
  const { user } = useAuth();
  const mounted = useModalMount(open);
  const isEdit = !!editing;

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ActivityCategory>(defaultCategory);
  const [color, setColor] = useState(paletteAt(0));
  const [tracksDuration, setTracksDuration] = useState(true);
  const [metrics, setMetrics] = useState<ActivityMetric[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Düzenlenen aktivitede kayıtlı metrik kimlikleri sabit kalır (log'lar bunlara bağlı).
  const lockedIds = useMemo(
    () => (editing?.metrics ?? []).map((m) => m.id),
    [editing],
  );

  useEffect(() => {
    if (!open) return;
    setError(null);
    setBusy(false);
    if (editing) {
      setName(editing.name);
      setCategory(editing.category);
      setColor(editing.color ?? paletteAt(colorSeed));
      setTracksDuration(editing.tracksDuration);
      setMetrics(editing.metrics ?? []);
    } else {
      setName('');
      setCategory(defaultCategory);
      setColor(paletteAt(colorSeed));
      setTracksDuration(true);
      setMetrics([]);
    }
  }, [open, editing, colorSeed, defaultCategory]);

  const copy = COPY[category];

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!name.trim()) return setError(`${copy.name} gir.`);
    const emptyLabel = metrics.find((m) => !m.label.trim());
    if (emptyLabel) return setError('Adı boş bir ölçü var.');
    const ids = metrics.map((m) => m.id);
    if (new Set(ids).size !== ids.length) return setError('İki ölçü aynı kimliği taşıyor.');

    setBusy(true);
    setError(null);
    try {
      const input = {
        name,
        category,
        color,
        metrics, // etiket/birim kırpma ve isteğe bağlı alan temizliği db katmanında
        tracksDuration,
      };
      if (editing) await updateActivity(user.uid, editing.id, input);
      else await addActivity(user.uid, input);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const onArchive = async () => {
    if (!user || !editing) return;
    setBusy(true);
    try {
      await setActivityArchived(user.uid, editing.id, !editing.archived);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Güncellenemedi.');
      setBusy(false);
    }
  };

  // Aktivite silinse de kayıtları durur; listede "Silinmiş aktivite" görünür.
  // Bu yüzden varsayılan öneri arşivlemek, silmek değil.
  const onDelete = async () => {
    if (!user || !editing) return;
    const ok = window.confirm(
      'Silinsin mi? Geçmiş kayıtlar silinmez ama adını kaybeder. ' +
        'Sadece listeden gizlemek istiyorsan "Arşivle" daha uygun.',
    );
    if (!ok) return;
    setBusy(true);
    try {
      await deleteActivity(user.uid, editing.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Silinemedi.');
      setBusy(false);
    }
  };

  if (!open) return null;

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
          'bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-2xl my-4 max-h-[92vh] flex flex-col origin-center ' +
          'transition-[transform,opacity] duration-200 ease-out-quart ' +
          (mounted ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.97]')
        }
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? copy.edit : copy.add}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">
            {isEdit ? copy.edit : copy.add}
          </h2>
          <button type="button" onClick={onClose} className={CLOSE_BTN} aria-label="Kapat">
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          <div className="flex items-end gap-3">
            <label className="flex-1 text-sm text-slate-700 dark:text-slate-200">
              {copy.name}
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={copy.placeholder}
                autoFocus
                className={`${inputBase} mt-1`}
              />
            </label>
            <div className="pb-2">
              <ColorPicker value={color} onChange={setColor} label="Renk" />
            </div>
          </div>

          <div className="space-y-2">
            <label className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={tracksDuration}
                onChange={(e) => setTracksDuration(e.target.checked)}
                className="mt-1 rounded"
              />
              <span>
                Süre tutulsun
                <span className="block text-xs text-slate-500 dark:text-slate-400">
                  Kapalıysa kronometre yok, sadece "yaptım" kaydı girilir (kitap, vitamin…).
                </span>
              </span>
            </label>
          </div>

          <div>
            <div className="text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
              Ölçüler
            </div>
            <p className="text-xs text-slate-500 mb-3 dark:text-slate-400">
              Her kayıtta ne gireceksin? Tür ve birimi seç. Özetin nasıl hesaplanacağı türe
              göre otomatik ayarlanır; İstatistik sekmesinden değiştirebilirsin.
            </p>
            <MetricEditor metrics={metrics} onChange={setMetrics} lockedIds={lockedIds} />
          </div>

          {error && (
            <div className="text-sm text-red-600 dark:text-red-400" role="alert">
              {error}
            </div>
          )}
        </form>

        <div className="flex items-center justify-between gap-2 px-5 py-4 border-t border-slate-200 dark:border-slate-700">
          <div className="flex gap-1">
            {isEdit && (
              <>
                <button
                  type="button"
                  onClick={onArchive}
                  disabled={busy}
                  className={GHOST_BTN}
                  title="Listeden gizler, kayıtlar durur"
                >
                  {editing?.archived ? 'Arşivden çıkar' : 'Arşivle'}
                </button>
                <button type="button" onClick={onDelete} disabled={busy} className={DANGER_BTN}>
                  Sil
                </button>
              </>
            )}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className={GHOST_BTN}>
              Vazgeç
            </button>
            <button type="button" onClick={onSubmit} disabled={busy} className={PRIMARY_BTN}>
              {busy ? 'Kaydediliyor…' : isEdit ? 'Kaydet' : 'Ekle'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

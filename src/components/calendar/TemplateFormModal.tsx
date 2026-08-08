import { useEffect, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { addEventTemplate, updateEventTemplate } from '../../lib/db';
import ColorPicker from '../ColorPicker';
import FeatureTreeEditor from './FeatureTreeEditor';
import { pruneFeatures } from './optionUtils';
import { useModalMount } from './useModalMount';
import { inputBase } from '../../lib/ui';
import type { CalendarFeature, EventTemplate } from '../../types';

interface Props {
  open: boolean;
  editing?: EventTemplate;
  onClose: () => void;
  onCreated?: (id: string) => void;
}

const DEFAULT_COLOR = '#2d63d9';

const INPUT = inputBase;

const PRIMARY_BTN =
  'bg-brand-600 hover:bg-brand-700 disabled:opacity-60 disabled:hover:bg-brand-600 ' +
  'text-white px-4 py-2 rounded-lg text-sm font-medium ' +
  'transition-[transform,background-color] duration-150 ease-out-quart ' +
  'active:scale-[0.98] ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:focus-visible:ring-offset-slate-800';

const GHOST_BTN =
  'px-4 py-2 rounded-lg text-sm text-slate-700 ' +
  'transition-[transform,background-color] duration-150 ease-out-quart ' +
  'hover:bg-slate-100 active:scale-[0.98] ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-800';

const CLOSE_BTN =
  'text-slate-500 hover:text-slate-700 transition-colors duration-150 rounded ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:text-slate-400 dark:hover:text-slate-200 dark:focus-visible:ring-offset-slate-800';

export default function TemplateFormModal({ open, editing, onClose, onCreated }: Props) {
  const { user } = useAuth();
  const isEdit = !!editing;
  const mounted = useModalMount(open);

  const [name, setName] = useState('');
  const [color, setColor] = useState(DEFAULT_COLOR);
  const [features, setFeatures] = useState<CalendarFeature[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setBusy(false);
    if (editing) {
      setName(editing.name);
      setColor(editing.color ?? DEFAULT_COLOR);
      setFeatures(editing.features ?? []);
    } else {
      setName('');
      setColor(DEFAULT_COLOR);
      setFeatures([]);
    }
  }, [open, editing]);

  if (!open) return null;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!name.trim()) {
      setError('Şablon adı zorunlu.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const cleaned = pruneFeatures(features);
      if (isEdit && editing) {
        await updateEventTemplate(user.uid, editing.id, {
          name,
          color,
          features: cleaned,
        });
      } else {
        const ref = await addEventTemplate(user.uid, {
          name,
          color,
          features: cleaned,
        });
        onCreated?.(ref.id);
      }
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Bir hata oluştu.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className={
        'fixed inset-0 z-40 bg-black/40 flex items-start sm:items-center justify-center p-2 sm:p-4 overflow-y-auto ' +
        'transition-opacity duration-150 ease-out-quart ' +
        (mounted ? 'opacity-100' : 'opacity-0')
      }
      onClick={onClose}
    >
      <div
        className={
          'bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-2xl my-4 max-h-[90vh] flex flex-col origin-center ' +
          'transition-[transform,opacity] duration-200 ease-out-quart ' +
          (mounted ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.97]')
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700">
          <h2 className="text-lg font-semibold dark:text-slate-100">
            {isEdit ? 'Şablonu Düzenle' : 'Yeni Etkinlik Şablonu'}
          </h2>
          <button type="button" onClick={onClose} className={CLOSE_BTN} aria-label="Kapat">
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="overflow-y-auto px-5 py-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
              Şablon adı
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="örn. Ders çalışma"
              required
              autoFocus
              className={INPUT}
            />
          </div>

          <div className="flex items-center gap-3">
            <ColorPicker value={color} onChange={setColor} label="Renk" />
            <span className="text-sm text-slate-600 dark:text-slate-300">Renk</span>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2 dark:text-slate-200">
              Özellikler
            </label>
            <p className="text-xs text-slate-500 mb-3 dark:text-slate-400">
              Her özelliğe seçenek, her seçeneğe alt seçenek ekleyebilirsin. Bu yapıyı sonradan da
              değiştirebilirsin.
            </p>
            <FeatureTreeEditor features={features} onChange={setFeatures} />
          </div>

          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        </form>

        <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-200 dark:border-slate-700">
          <button type="button" onClick={onClose} className={GHOST_BTN}>
            İptal
          </button>
          <button
            type="button"
            onClick={(e) => onSubmit(e as unknown as React.FormEvent)}
            disabled={busy}
            className={PRIMARY_BTN}
          >
            {busy ? 'Kaydediliyor…' : isEdit ? 'Güncelle' : 'Şablonu Kaydet'}
          </button>
        </div>
      </div>
    </div>
  );
}

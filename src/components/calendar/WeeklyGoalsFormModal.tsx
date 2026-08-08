import { useEffect, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { setWeeklyGoals } from '../../lib/db';
import { useModalMount } from './useModalMount';
import { inputBase } from '../../lib/ui';
import type { WeeklyGoals } from '../../types';

interface Props {
  open: boolean;
  existing: WeeklyGoals | null;
  onClose: () => void;
}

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
  'text-slate-500 hover:text-slate-700 ' +
  'transition-colors duration-150 ' +
  'rounded ' +
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 ' +
  'dark:text-slate-400 dark:hover:text-slate-200 dark:focus-visible:ring-offset-slate-800';

export default function WeeklyGoalsFormModal({ open, existing, onClose }: Props) {
  const { user } = useAuth();
  const mounted = useModalMount(open);
  const [questionCount, setQuestionCount] = useState('');
  const [studyHours, setStudyHours] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setBusy(false);
    setError(null);
    setQuestionCount(
      existing && Number.isFinite(existing.questionCount) ? String(existing.questionCount) : '',
    );
    setStudyHours(
      existing && Number.isFinite(existing.studyHours) ? String(existing.studyHours) : '',
    );
  }, [open, existing]);

  if (!open) return null;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const q = parseInt(questionCount, 10);
    const h = parseFloat(studyHours);
    if (Number.isNaN(q) || q < 0) {
      setError('Geçerli bir soru sayısı gir.');
      return;
    }
    if (Number.isNaN(h) || h < 0) {
      setError('Geçerli bir saat hedefi gir.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await setWeeklyGoals(user.uid, { questionCount: q, studyHours: h });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Hata');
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
          'bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-md my-4 origin-center ' +
          'transition-[transform,opacity] duration-200 ease-out-quart ' +
          (mounted ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.97]')
        }
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700">
          <h2 className="text-lg font-semibold dark:text-slate-100">Haftalık Hedefler</h2>
          <button type="button" onClick={onClose} className={CLOSE_BTN} aria-label="Kapat">
            ✕
          </button>
        </div>
        <form onSubmit={onSubmit} className="px-5 py-4 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
              Soru Sayısı (haftalık)
            </label>
            <input
              type="number"
              min={0}
              step={1}
              value={questionCount}
              onChange={(e) => setQuestionCount(e.target.value)}
              placeholder="örn. 500"
              required
              autoFocus
              className={INPUT}
            />
            <p className="text-xs text-slate-500 mt-1 dark:text-slate-400">
              Bu hafta toplam çözmek istediğin soru sayısı.
            </p>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
              Ders Çalışma Saati (haftalık)
            </label>
            <input
              type="number"
              min={0}
              step={0.5}
              value={studyHours}
              onChange={(e) => setStudyHours(e.target.value)}
              placeholder="örn. 20"
              required
              className={INPUT}
            />
            <p className="text-xs text-slate-500 mt-1 dark:text-slate-400">
              Bu hafta toplam çalışmak istediğin saat.
            </p>
          </div>

          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={onClose} className={GHOST_BTN}>
              İptal
            </button>
            <button type="submit" disabled={busy} className={PRIMARY_BTN}>
              {busy ? 'Kaydediliyor…' : 'Kaydet'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

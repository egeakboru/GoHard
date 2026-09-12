import { useEffect, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { addActivityGoal, deleteActivityGoal, updateActivityGoal } from '../../lib/db';
import {
  inputBase,
  CLOSE_BTN,
  DANGER_BTN,
  GHOST_BTN,
  PRIMARY_BTN,
  SEGMENT_ACTIVE,
  SEGMENT_INACTIVE,
} from '../../lib/ui';
import { useModalMount } from '../calendar/useModalMount';
import { unitOf } from '../../lib/activities';
import {
  GOAL_DURATION_METRIC,
  GOAL_MODE_LABEL,
  GOAL_PERIOD_LABEL,
  metricIsNumeric,
  type Activity,
  type ActivityGoal,
  type GoalMode,
  type GoalPeriod,
} from '../../types';

interface Props {
  open: boolean;
  activity: Activity | null;
  editing?: ActivityGoal | null;
  onClose: () => void;
}

// Sayaç seçimi: gün sayısı (frekans), toplam süre veya bir metriğin toplamı.
const DAYS_OPTION = '__days__';

export default function GoalFormModal({ open, activity, editing, onClose }: Props) {
  const { user } = useAuth();
  const mounted = useModalMount(open);

  const [period, setPeriod] = useState<GoalPeriod>('week');
  const [mode, setMode] = useState<GoalMode>('atLeast');
  const [counter, setCounter] = useState<string>(DAYS_OPTION);
  const [target, setTarget] = useState('3');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setBusy(false);
    if (editing) {
      setPeriod(editing.period);
      setMode(editing.mode);
      setCounter(editing.metricId ?? DAYS_OPTION);
      setTarget(String(editing.target));
    } else {
      setPeriod('week');
      setMode('atLeast');
      setCounter(DAYS_OPTION);
      setTarget('3');
    }
  }, [open, editing]);

  if (!open || !activity) return null;

  const numericMetrics = (activity.metrics ?? []).filter((m) => metricIsNumeric(m.kind));

  const unitHint = (() => {
    if (counter === DAYS_OPTION) return 'gün';
    if (counter === GOAL_DURATION_METRIC) return 'dakika';
    const m = numericMetrics.find((x) => x.id === counter);
    return m ? unitOf(m) || 'adet' : '';
  })();

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const n = Number(target.replace(',', '.'));
    if (!Number.isFinite(n) || n <= 0) return setError('Geçerli bir hedef gir.');

    setBusy(true);
    setError(null);
    try {
      const input = {
        activityId: activity.id,
        period,
        metricId: counter === DAYS_OPTION ? undefined : counter,
        target: n,
        mode,
      };
      if (editing) await updateActivityGoal(user.uid, editing.id, input);
      else await addActivityGoal(user.uid, input);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilemedi.');
    } finally {
      setBusy(false);
    }
  };

  const onDelete = async () => {
    if (!user || !editing) return;
    setBusy(true);
    try {
      await deleteActivityGoal(user.uid, editing.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Silinemedi.');
      setBusy(false);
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
          'bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-md my-4 origin-center ' +
          'transition-[transform,opacity] duration-200 ease-out-quart ' +
          (mounted ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.97]')
        }
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Hedef"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700">
          <h2 className="font-semibold text-slate-900 dark:text-slate-100">
            {activity.name} · hedef
          </h2>
          <button type="button" onClick={onClose} className={CLOSE_BTN} aria-label="Kapat">
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="px-5 py-4 space-y-4">
          <div>
            <div className="text-sm text-slate-700 mb-1 dark:text-slate-200">Dönem</div>
            <div className="flex gap-2">
              {(['week', 'month'] as GoalPeriod[]).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPeriod(p)}
                  className={period === p ? SEGMENT_ACTIVE : SEGMENT_INACTIVE}
                >
                  {GOAL_PERIOD_LABEL[p]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-sm text-slate-700 mb-1 dark:text-slate-200">Yön</div>
            <div className="flex gap-2">
              {(['atLeast', 'atMost'] as GoalMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMode(m)}
                  className={mode === m ? SEGMENT_ACTIVE : SEGMENT_INACTIVE}
                >
                  {GOAL_MODE_LABEL[m]}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-500 mt-1 dark:text-slate-400">
              "En fazla", kısıtlamak istediğin alışkanlıklar için — haftada en fazla 2 gün gibi.
            </p>
          </div>

          <label className="block text-sm text-slate-700 dark:text-slate-200">
            Ne sayılsın?
            <select
              value={counter}
              onChange={(e) => setCounter(e.target.value)}
              className={`${inputBase} mt-1`}
            >
              <option value={DAYS_OPTION}>Aktivite yapılan gün sayısı</option>
              {activity.tracksDuration && (
                <option value={GOAL_DURATION_METRIC}>Toplam süre (dakika)</option>
              )}
              {numericMetrics.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} toplamı
                </option>
              ))}
            </select>
          </label>

          <label className="block text-sm text-slate-700 dark:text-slate-200">
            Hedef {unitHint && <span className="text-slate-400">({unitHint})</span>}
            <input
              inputMode="decimal"
              value={target}
              onChange={(e) => setTarget(e.target.value.replace(/[^0-9.,]/g, ''))}
              className={`${inputBase} mt-1`}
            />
          </label>

          {error && (
            <div className="text-sm text-red-600 dark:text-red-400" role="alert">
              {error}
            </div>
          )}
        </form>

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
  );
}

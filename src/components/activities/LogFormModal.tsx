import { useEffect, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { addActivityLog, linkActivityPlanToLog, updateActivityLog } from '../../lib/db';
import {
  inputBase,
  pressable,
  focusRing,
  CLOSE_BTN,
  GHOST_BTN,
  PRIMARY_BTN,
} from '../../lib/ui';
import { toLocalDateTimeInput, parseLocalDateTime } from '../../lib/calendar';
import { formatDuration } from '../../lib/time';
import { useModalMount } from '../calendar/useModalMount';
import MetricFields, {
  draftFromValues,
  draftToValues,
  missingRequired,
  type MetricDraft,
} from './MetricFields';
import type {
  Activity,
  ActivityLog,
  CalendarActivityPlan,
  EntryMode,
  SessionPauseRecord,
} from '../../types';

interface Props {
  open: boolean;
  activity: Activity | null;
  editing?: ActivityLog | null;
  /** Kronometreden gelen kayıtta: geçen süre (sn), başlangıç ve molalar. */
  timer?: {
    durationSec: number;
    startedAt: Date;
    pauses?: SessionPauseRecord[];
  } | null;
  /**
   * Takvimden "Yaptım" ile açıldıysa kaynak plan. Form plandan doldurulur ve
   * kayıt oluşunca plan bu kayda bağlanır.
   */
  plan?: CalendarActivityPlan | null;
  onClose: () => void;
  onSaved?: () => void;
}

const MOODS = ['😞', '🙁', '😐', '🙂', '😄'];

const scaleBtn = (selected: boolean) =>
  `h-9 rounded-lg border text-sm font-medium ${pressable} ${focusRing} ` +
  'dark:focus-visible:ring-offset-slate-800 ' +
  (selected
    ? 'bg-brand-600 text-white border-brand-600'
    : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50 ' +
      'dark:bg-slate-700 dark:text-slate-300 dark:border-slate-600 dark:hover:bg-slate-600');

export default function LogFormModal({
  open,
  activity,
  editing,
  timer,
  plan,
  onClose,
  onSaved,
}: Props) {
  const { user } = useAuth();
  const mounted = useModalMount(open);
  const isEdit = !!editing;

  const [startsAt, setStartsAt] = useState('');
  const [minutes, setMinutes] = useState('');
  const [draft, setDraft] = useState<MetricDraft>({});
  const [effort, setEffort] = useState<number | null>(null);
  const [mood, setMood] = useState<number | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !activity) return;
    setError(null);
    setBusy(false);
    if (editing) {
      setStartsAt(toLocalDateTimeInput(editing.startedAt.toDate()));
      setMinutes(editing.durationSec ? String(Math.round(editing.durationSec / 60)) : '');
      setDraft(draftFromValues(activity.metrics ?? [], editing.values));
      setEffort(editing.effort ?? null);
      setMood(editing.mood ?? null);
      setNote(editing.note ?? '');
      return;
    }
    // Öncelik: kronometre > plan > şimdi. Plandan açıldıysa saat ve hedefler
    // hazır gelir — kullanıcı yalnızca gerçekleşeni düzeltir.
    const planStart = plan?.startsAt.toDate();
    const start = timer?.startedAt ?? planStart ?? new Date();
    setStartsAt(toLocalDateTimeInput(start));
    if (timer) {
      setMinutes(String(Math.max(1, Math.round(timer.durationSec / 60))));
    } else if (plan && !plan.allDay) {
      const mins = Math.round(
        (plan.endsAt.toMillis() - plan.startsAt.toMillis()) / 60000,
      );
      setMinutes(mins > 0 ? String(mins) : '');
    } else {
      setMinutes('');
    }
    setDraft(
      plan?.targets
        ? Object.fromEntries(Object.entries(plan.targets).map(([k, v]) => [k, String(v)]))
        : {},
    );
    setEffort(null);
    setMood(null);
    setNote('');
  }, [open, activity, editing, timer, plan]);

  if (!open || !activity) return null;

  const metrics = activity.metrics ?? [];
  const fromTimer = !!timer && !isEdit;

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!startsAt) return setError('Tarih ve saat gir.');

    const missing = missingRequired(metrics, draft);
    if (missing) return setError(`"${missing}" alanı zorunlu.`);

    const started = parseLocalDateTime(startsAt);
    if (Number.isNaN(started.getTime())) return setError('Tarih okunamadı.');

    // Kronometreden gelen kayıtta saniye hassasiyeti korunur; elle girişte
    // dakika yeterli.
    const mins = Number(minutes.replace(',', '.'));
    let durationSec = 0;
    if (activity.tracksDuration) {
      if (fromTimer && String(Math.round(timer!.durationSec / 60)) === minutes) {
        durationSec = timer!.durationSec;
      } else {
        if (!minutes.trim() || !Number.isFinite(mins) || mins <= 0) {
          return setError('Süreyi dakika olarak gir.');
        }
        durationSec = Math.round(mins * 60);
      }
    }

    setBusy(true);
    setError(null);
    try {
      const entryMode: EntryMode = fromTimer ? 'timer' : editing?.entryMode ?? 'manual';
      const input = {
        activityId: activity.id,
        entryMode,
        startedAt: started,
        endedAt: new Date(started.getTime() + durationSec * 1000),
        durationSec,
        values: draftToValues(metrics, draft),
        effort: effort ?? undefined,
        mood: mood ?? undefined,
        note,
        pauses: fromTimer ? timer?.pauses : undefined,
        planId: plan?.id ?? editing?.planId,
      };
      if (editing) {
        await updateActivityLog(user.uid, editing.id, input);
      } else {
        const ref = await addActivityLog(user.uid, input);
        // Bağ tek yerde kuruluyor: kayıt var ama plan "yapılmadı" görünen bir
        // ara duruma hiç düşmesin.
        if (plan) await linkActivityPlanToLog(user.uid, plan.id, ref.id);
      }
      onSaved?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilemedi.');
    } finally {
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
          'bg-white dark:bg-slate-800 rounded-2xl shadow-xl w-full max-w-lg my-4 max-h-[92vh] flex flex-col origin-center ' +
          'transition-[transform,opacity] duration-200 ease-out-quart ' +
          (mounted ? 'opacity-100 scale-100' : 'opacity-0 scale-[0.97]')
        }
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={isEdit ? 'Kaydı düzenle' : 'Yeni kayıt'}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-700">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{ backgroundColor: activity.color ?? '#94a3b8' }}
            />
            <h2 className="font-semibold text-slate-900 truncate dark:text-slate-100">
              {activity.name}
            </h2>
          </div>
          <button type="button" onClick={onClose} className={CLOSE_BTN} aria-label="Kapat">
            ✕
          </button>
        </div>

        <form onSubmit={onSubmit} className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {fromTimer && (
            <div className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
              Kronometre: {formatDuration(timer!.durationSec)}
            </div>
          )}

          {plan && !isEdit && (
            <div className="rounded-xl bg-slate-100 px-3 py-2 text-sm text-slate-600 dark:bg-slate-700/60 dark:text-slate-300">
              Takvimdeki plandan dolduruldu. Gerçekleşeni düzeltip kaydet — plan bu kayda
              bağlanacak.
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-sm text-slate-700 dark:text-slate-200">
              Başlangıç
              <input
                type="datetime-local"
                value={startsAt}
                onChange={(e) => setStartsAt(e.target.value)}
                className={`${inputBase} mt-1`}
              />
            </label>
            {activity.tracksDuration && (
              <label className="text-sm text-slate-700 dark:text-slate-200">
                Süre (dakika)
                <input
                  inputMode="numeric"
                  value={minutes}
                  onChange={(e) => setMinutes(e.target.value.replace(/[^0-9]/g, ''))}
                  placeholder="45"
                  className={`${inputBase} mt-1`}
                />
              </label>
            )}
          </div>

          <MetricFields metrics={metrics} draft={draft} onChange={setDraft} />

          <div>
            <div className="flex items-center justify-between text-sm text-slate-700 dark:text-slate-200">
              <span>Zorlanma</span>
              <span className="text-xs text-slate-400 dark:text-slate-500">
                {effort ? `${effort} / 10` : 'seçilmedi'}
              </span>
            </div>
            <div className="grid grid-cols-10 gap-1 mt-1">
              {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setEffort((prev) => (prev === n ? null : n))}
                  className={scaleBtn(effort === n)}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="text-sm text-slate-700 dark:text-slate-200">Nasıl geçti?</div>
            <div className="grid grid-cols-5 gap-1 mt-1">
              {MOODS.map((emoji, i) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setMood((prev) => (prev === i + 1 ? null : i + 1))}
                  className={`${scaleBtn(mood === i + 1)} text-base`}
                  aria-label={`Ruh hali ${i + 1}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          <label className="block text-sm text-slate-700 dark:text-slate-200">
            Not
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              className={`${inputBase} mt-1 resize-y`}
            />
          </label>

          {error && (
            <div className="text-sm text-red-600 dark:text-red-400" role="alert">
              {error}
            </div>
          )}
        </form>

        <div className="flex justify-end gap-2 px-5 py-4 border-t border-slate-200 dark:border-slate-700">
          <button type="button" onClick={onClose} className={GHOST_BTN}>
            Vazgeç
          </button>
          <button type="button" onClick={onSubmit} disabled={busy} className={PRIMARY_BTN}>
            {busy ? 'Kaydediliyor…' : isEdit ? 'Kaydet' : 'Kaydet'}
          </button>
        </div>
      </div>
    </div>
  );
}

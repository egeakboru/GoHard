import { useMemo, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { addWorkout, linkWorkoutPlan, updateWorkout } from '../../lib/db';
import { inputBase, pressable, focusRing, focusRingNeutral } from '../../lib/ui';
import { toLocalDateInput } from '../../lib/calendar';
import {
  formatMinutes,
  hasAnyData,
  summarizeEntries,
  type LastPerformance,
} from '../../lib/workout';
import SessionEntries from './SessionEntries';
import type { EntryMode, Exercise, SessionEntry } from '../../types';

export interface WorkoutDraft {
  name: string;
  templateId?: string;
  planId?: string;
  entryMode: EntryMode;
  startedAt: Date;
  durationSec: number;
  entries: SessionEntry[];
  note?: string;
}

type Mode = 'review' | 'past' | 'edit';

interface Props {
  /**
   * review → canlı antrenman bitti, kontrol et; past → geçmiş antrenman ekle;
   * edit → kaydedilmiş antrenmanı düzelt. Üçü de aynı ekran.
   */
  mode: Mode;
  draft: WorkoutDraft;
  editingId?: string;
  library: Exercise[];
  lastByExercise: Record<string, LastPerformance>;
  onSaved: () => void;
  /** Vazgeç. review modunda formdaki düzeltmeler canlı antrenmana geri taşınır. */
  onCancel: (entries: SessionEntry[]) => void;
}

const TITLE: Record<Mode, string> = {
  review: 'Antrenmanı kaydet',
  past: 'Geçmiş antrenman ekle',
  edit: 'Antrenmanı düzenle',
};

const LABEL = 'block text-xs font-medium text-slate-500 mb-1 dark:text-slate-400';

const pad2 = (n: number) => String(n).padStart(2, '0');
const toTime = (d: Date) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;

export default function WorkoutForm({
  mode,
  draft,
  editingId,
  library,
  lastByExercise,
  onSaved,
  onCancel,
}: Props) {
  const { user } = useAuth();
  const initialMinutes = String(Math.max(1, Math.round(draft.durationSec / 60)));

  const [name, setName] = useState(draft.name);
  const [date, setDate] = useState(() => toLocalDateInput(draft.startedAt));
  const [time, setTime] = useState(() => toTime(draft.startedAt));
  const [minutes, setMinutes] = useState(initialMinutes);
  const [entries, setEntries] = useState<SessionEntry[]>(draft.entries);
  const [note, setNote] = useState(draft.note ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const summary = useMemo(() => summarizeEntries(entries), [entries]);

  const onSubmit = async () => {
    if (!user) return;
    const startedAt = new Date(`${date}T${time || '00:00'}:00`);
    if (!date || Number.isNaN(startedAt.getTime())) return setError('Tarih ve saat gir.');
    const mins = Number(minutes.replace(',', '.'));
    if (!Number.isFinite(mins) || mins <= 0) return setError('Süreyi dakika olarak gir.');
    if (!hasAnyData(entries)) {
      return setError('En az bir set ya da kardiyo süresi gir.');
    }

    setBusy(true);
    setError(null);
    try {
      const input = {
        templateId: draft.templateId,
        name: name.trim() || draft.name || 'Antrenman',
        entryMode: draft.entryMode,
        startedAt,
        // Dakika değiştirilmediyse kronometrenin saniye hassasiyeti korunur.
        durationSec: minutes === initialMinutes ? draft.durationSec : Math.round(mins * 60),
        entries,
        note,
        planId: draft.planId,
      };
      if (editingId) {
        await updateWorkout(user.uid, editingId, input);
      } else {
        const ref = await addWorkout(user.uid, input);
        if (draft.planId) {
          // Plan bu arada silinmiş olabilir; antrenman kaydı yine de geçerli.
          try {
            await linkWorkoutPlan(user.uid, draft.planId, ref.id);
          } catch {
            /* bağlanamadıysa yok say */
          }
        }
      }
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kaydedilemedi.');
      setBusy(false);
    }
  };

  const summaryParts: string[] = [];
  if (summary.exercises > 0) summaryParts.push(`${summary.exercises} hareket`);
  if (summary.sets > 0) summaryParts.push(`${summary.sets} set`);
  if (summary.volume > 0) {
    summaryParts.push(`${Math.round(summary.volume).toLocaleString('tr-TR')} kg`);
  }
  if (summary.cardioSec > 0) summaryParts.push(`${formatMinutes(summary.cardioSec)} kardiyo`);

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => onCancel(entries)}
        className={`-ml-2 px-2 py-1.5 rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-100 ${pressable} ${focusRingNeutral} dark:text-slate-300 dark:hover:bg-slate-800`}
      >
        ← {mode === 'review' ? 'Antrenmana dön' : 'Vazgeç'}
      </button>

      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">{TITLE[mode]}</h1>
        {mode === 'review' && (
          <p className="text-sm text-slate-500 mt-0.5 dark:text-slate-400">
            Kontrol et, gerekirse düzelt. Boş bıraktığın setler kaydedilmez.
          </p>
        )}
      </div>

      <section className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3 dark:bg-slate-800 dark:border-slate-700">
        {draft.templateId ? (
          <div>
            <div className={LABEL}>Şablon</div>
            <div className="font-semibold text-slate-900 dark:text-slate-100">{draft.name}</div>
          </div>
        ) : (
          <label className="block">
            <span className={LABEL}>Ad</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Antrenman"
              className={inputBase}
            />
          </label>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          <label className="col-span-2 sm:col-span-1 block">
            <span className={LABEL}>Tarih</span>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={inputBase}
            />
          </label>
          <label className="block">
            <span className={LABEL}>Başlangıç</span>
            <input
              type="time"
              value={time}
              onChange={(e) => setTime(e.target.value)}
              className={inputBase}
            />
          </label>
          <label className="block">
            <span className={LABEL}>Süre (dk)</span>
            <input
              inputMode="numeric"
              value={minutes}
              onChange={(e) => setMinutes(e.target.value.replace(/[^0-9]/g, ''))}
              className={inputBase}
            />
          </label>
        </div>
      </section>

      <SessionEntries
        entries={entries}
        onChange={setEntries}
        library={library}
        lastByExercise={lastByExercise}
      />

      <label className="block">
        <span className={LABEL}>Not (isteğe bağlı)</span>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2}
          placeholder="Nasıl geçti?"
          className={`${inputBase} resize-y`}
        />
      </label>

      {error && (
        <p className="text-sm text-red-600 dark:text-red-400" role="alert">
          {error}
        </p>
      )}

      {/* Kaydet mobilde alta yapışık: uzun listede yukarı kaydırmak gerekmesin. */}
      <div className="sticky bottom-0 z-[5] -mx-4 px-4 py-3 bg-slate-50/95 backdrop-blur border-t border-slate-200 dark:bg-slate-900/95 dark:border-slate-700 sm:static sm:mx-0 sm:px-0 sm:py-0 sm:bg-transparent sm:border-0 sm:backdrop-blur-none dark:sm:bg-transparent">
        {summaryParts.length > 0 && (
          <div className="text-xs text-slate-500 mb-2 dark:text-slate-400">
            {summaryParts.join(' · ')}
          </div>
        )}
        <button
          type="button"
          onClick={onSubmit}
          disabled={busy}
          className={`w-full py-3 rounded-xl bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white font-semibold ${pressable} ${focusRing} dark:focus-visible:ring-offset-slate-900`}
        >
          {busy ? 'Kaydediliyor…' : 'Kaydet'}
        </button>
      </div>
    </div>
  );
}

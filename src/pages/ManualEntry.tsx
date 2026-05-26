import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useSubjects } from '../hooks/useSubjects';
import { useSources } from '../hooks/useSources';
import SubjectSelect from '../components/SubjectSelect';
import SourceSelect from '../components/SourceSelect';
import { saveSession } from '../lib/db';
import { formatDuration } from '../lib/time';
import type { SessionType } from '../types';

type TimeMode = 'duration' | 'range';

function todayLocalISO(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export default function ManualEntry() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { subjects } = useSubjects();
  const { sources } = useSources();

  const [type, setType] = useState<SessionType>('question');
  const [subjectId, setSubjectId] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [date, setDate] = useState<string>(todayLocalISO());
  const [timeMode, setTimeMode] = useState<TimeMode>('duration');
  const [minutes, setMinutes] = useState('');
  const [startTime, setStartTime] = useState(''); // HH:MM
  const [endTime, setEndTime] = useState(''); // HH:MM
  const [questionCount, setQuestionCount] = useState('');
  const [correctCount, setCorrectCount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isQuestion = type === 'question';

  // Saat aralığından otomatik hesaplanan süre (önizleme için)
  const rangeDurationSec = useMemo(() => {
    if (timeMode !== 'range' || !startTime || !endTime) return null;
    const start = new Date(`${date}T${startTime}:00`);
    let end = new Date(`${date}T${endTime}:00`);
    // Gece yarısını geçen oturum (örn. 23:00 → 01:00) → +1 gün
    if (end.getTime() <= start.getTime()) {
      end = new Date(end.getTime() + 24 * 3600 * 1000);
    }
    return Math.floor((end.getTime() - start.getTime()) / 1000);
  }, [timeMode, startTime, endTime, date]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!subjectId) return setError('Ders seç.');
    if (isQuestion && Number(correctCount || 0) > Number(questionCount || 0)) {
      return setError('Doğru, soru sayısından büyük olamaz.');
    }

    let durationSec: number;
    let startedAt: Date;
    let endedAt: Date;

    if (timeMode === 'range') {
      if (!startTime || !endTime) return setError('Başlangıç ve bitiş saatini gir.');
      if (rangeDurationSec === null || rangeDurationSec <= 0) {
        return setError('Geçerli bir saat aralığı gir.');
      }
      startedAt = new Date(`${date}T${startTime}:00`);
      endedAt = new Date(startedAt.getTime() + rangeDurationSec * 1000);
      durationSec = rangeDurationSec;
    } else {
      const mins = Number(minutes);
      if (!mins || mins <= 0) return setError('Geçerli bir süre gir.');
      durationSec = Math.round(mins * 60);
      endedAt = new Date(`${date}T12:00:00`);
      startedAt = new Date(endedAt.getTime() - durationSec * 1000);
    }

    setBusy(true);
    setError(null);
    try {
      await saveSession(user.uid, {
        type,
        entryMode: 'manual',
        subjectId,
        sourceId: sourceId || undefined,
        startedAt,
        endedAt,
        durationSec,
        questionCount: isQuestion ? Number(questionCount || 0) : undefined,
        correctCount: isQuestion ? Number(correctCount || 0) : undefined,
        note,
      });
      navigate('/history');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kaydedilemedi');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm dark:bg-slate-800 dark:border-slate-700">
        <h1 className="text-2xl font-bold mb-1 dark:text-slate-100">Manuel / Ekstra Giriş</h1>
        <p className="text-slate-500 mb-6 dark:text-slate-400">Oturum başlatmadan kaydet.</p>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <TypeBox value="question" picked={type} onPick={setType} title="Soru Çözümü" />
            <TypeBox value="topic" picked={type} onPick={setType} title="Konu Çalışma" />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">Ders</label>
            <SubjectSelect subjects={subjects} value={subjectId} onChange={setSubjectId} required />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
              Kaynak (opsiyonel)
            </label>
            <SourceSelect sources={sources} value={sourceId} onChange={setSourceId} subjectId={subjectId} />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">Tarih</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100"
              required
            />
          </div>

          {/* Zaman giriş yöntemi */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2 dark:text-slate-200">Süre nasıl?</label>
            <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-lg mb-3 dark:bg-slate-700">
              <button
                type="button"
                onClick={() => setTimeMode('duration')}
                className={`py-2 rounded-md text-sm font-medium transition ${
                  timeMode === 'duration'
                    ? 'bg-white shadow-sm text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Dakika
              </button>
              <button
                type="button"
                onClick={() => setTimeMode('range')}
                className={`py-2 rounded-md text-sm font-medium transition ${
                  timeMode === 'range'
                    ? 'bg-white shadow-sm text-slate-900 dark:bg-slate-800 dark:text-slate-100'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                Saat aralığı
              </button>
            </div>

            {timeMode === 'duration' ? (
              <input
                type="number"
                min={1}
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                placeholder="Süre (dakika)"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100"
              />
            ) : (
              <div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-slate-500 mb-1 dark:text-slate-400">Başlangıç</label>
                    <input
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1 dark:text-slate-400">Bitiş</label>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100"
                    />
                  </div>
                </div>
                {rangeDurationSec !== null && rangeDurationSec > 0 && (
                  <p className="text-xs text-slate-500 mt-2 dark:text-slate-400">
                    Hesaplanan süre:{' '}
                    <strong className="dark:text-slate-200">{formatDuration(rangeDurationSec)}</strong>
                  </p>
                )}
              </div>
            )}
          </div>

          {isQuestion && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">Soru Sayısı</label>
                <input
                  type="number"
                  min={0}
                  value={questionCount}
                  onChange={(e) => setQuestionCount(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">Doğru</label>
                <input
                  type="number"
                  min={0}
                  value={correctCount}
                  onChange={(e) => setCorrectCount(e.target.value)}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">Not (opsiyonel)</label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100"
            />
          </div>

          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={busy}
              className="bg-brand-500 hover:bg-brand-600 disabled:opacity-60 text-white font-medium px-6 py-2.5 rounded-xl"
            >
              {busy ? 'Kaydediliyor…' : 'Kaydet'}
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="text-slate-600 hover:bg-slate-100 px-4 py-2.5 rounded-xl dark:text-slate-300 dark:hover:bg-slate-700"
            >
              Vazgeç
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function TypeBox({
  value,
  picked,
  onPick,
  title,
}: {
  value: SessionType;
  picked: SessionType;
  onPick: (v: SessionType) => void;
  title: string;
}) {
  const active = picked === value;
  return (
    <button
      type="button"
      onClick={() => onPick(value)}
      className={`rounded-xl border-2 p-3 font-medium transition ${
        active
          ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300'
          : 'border-slate-200 hover:border-slate-300 text-slate-700 dark:border-slate-700 dark:hover:border-slate-600 dark:text-slate-200'
      }`}
    >
      {title}
    </button>
  );
}

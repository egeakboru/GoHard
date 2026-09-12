import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '../../auth/AuthContext';
import { useActivities } from '../../hooks/useActivities';
import { useActivityLogs } from '../../hooks/useActivityLogs';
import { useExams } from '../../hooks/useExams';
import { useSessions } from '../../hooks/useSessions';
import { useSources } from '../../hooks/useSources';
import { useSubjects } from '../../hooks/useSubjects';
import { useTutors } from '../../hooks/useTutors';
import { useWorkouts } from '../../hooks/useWorkouts';
import SubjectSelect from '../SubjectSelect';
import SourceSelect from '../SourceSelect';
import HistoryRow, { type HistoryLookup } from './HistoryRow';
import {
  deleteActivityLog,
  deleteExam,
  deleteSession,
  deleteWorkout,
  unlinkActivityPlan,
  unlinkWorkoutPlan,
} from '../../lib/db';
import {
  buildHistory,
  dayHeading,
  groupByDay,
  HISTORY_KINDS,
  HISTORY_KIND_LABEL,
  type HistoryDay,
  type HistoryEntry,
  type HistoryKind,
} from '../../lib/history';
import { buildSubjectColorMap, FALLBACK_COLOR } from '../../lib/colors';
import { formatHours } from '../../lib/time';
import { CARD, focusRing, inputBase, pressable } from '../../lib/ui';

type KindFilter = HistoryKind | 'all';

// İlk çizim hafif kalsın. Sayfalama gün bölmez: sınır aşılana kadar bütün günler
// eklenir, böylece gün başlığındaki toplam hep doğru kalır.
const PAGE = 40;

const CHIP_BASE = `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm font-medium ${pressable} ${focusRing}`;
const CHIP_ON = `${CHIP_BASE} border-brand-500 bg-brand-50 text-brand-700 dark:border-brand-500 dark:bg-brand-500/20 dark:text-brand-300`;
const CHIP_OFF = `${CHIP_BASE} border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700`;

/** Yönet > Geçmiş: ders, deneme, spor ve hobi kayıtları gün gün, tek akışta. */
export default function HistoryPanel() {
  const { user } = useAuth();
  const { sessions, loading: loadingSessions } = useSessions();
  const { exams, loading: loadingExams } = useExams();
  const { workouts, loading: loadingWorkouts } = useWorkouts();
  const { logs, loading: loadingLogs } = useActivityLogs();
  const { activities, loading: loadingActivities } = useActivities();
  const { subjects } = useSubjects();
  const { sources } = useSources();
  const { tutors } = useTutors();

  const [kind, setKind] = useState<KindFilter>('all');
  const [subjectId, setSubjectId] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [openKey, setOpenKey] = useState<string | null>(null);

  const lookup = useMemo<HistoryLookup>(() => {
    const colorMap = buildSubjectColorMap(subjects);
    const subjectById = new Map(subjects.map((s) => [s.id, s.name]));
    const sourceById = new Map(sources.map((s) => [s.id, s.name]));
    const tutorById = new Map(tutors.map((t) => [t.id, t.name]));
    return {
      subjectName: (id) => subjectById.get(id) ?? 'Bilinmeyen ders',
      subjectColor: (id) => colorMap[id] || FALLBACK_COLOR,
      sourceName: (id) => sourceById.get(id) ?? null,
      tutorName: (id) => tutorById.get(id) ?? null,
    };
  }, [subjects, sources, tutors]);

  const all = useMemo(
    () => buildHistory({ sessions, exams, workouts, logs, activities }),
    [sessions, exams, workouts, logs, activities],
  );

  // Tarih ve ders/kaynak süzgeci önce uygulanır; tür çipleri sayılarını bu kümeden alır.
  const inRange = useMemo(() => {
    const fromTs = from ? new Date(`${from}T00:00:00`).getTime() : null;
    const toTs = to ? new Date(`${to}T23:59:59`).getTime() : null;
    return all.filter((entry) => {
      const t = entry.at.getTime();
      if (fromTs !== null && t < fromTs) return false;
      if (toTs !== null && t > toTs) return false;
      if (entry.source === 'session') {
        if (subjectId && entry.session.subjectId !== subjectId) return false;
        if (sourceId && entry.session.sourceId !== sourceId) return false;
      }
      return true;
    });
  }, [all, from, to, subjectId, sourceId]);

  const counts = useMemo(() => {
    const c: Record<HistoryKind, number> = { study: 0, exam: 0, sport: 0, hobby: 0 };
    for (const entry of inRange) c[entry.kind] += 1;
    return c;
  }, [inRange]);

  const filtered = useMemo(
    () => (kind === 'all' ? inRange : inRange.filter((entry) => entry.kind === kind)),
    [inRange, kind],
  );

  const days = useMemo(() => groupByDay(filtered), [filtered]);

  const { visibleDays, shownCount } = useMemo(() => {
    const out: HistoryDay[] = [];
    let n = 0;
    for (const day of days) {
      if (n >= limit) break;
      out.push(day);
      n += day.entries.length;
    }
    return { visibleDays: out, shownCount: n };
  }, [days, limit]);

  useEffect(() => {
    setLimit(PAGE);
  }, [kind, from, to, subjectId, sourceId]);

  if (!user) return null;

  // Ders/kaynak seçimi yalnızca Ders türünde görünür; türden çıkınca görünmez
  // bir süzgeç olarak kalmasın diye temizlenir.
  const changeKind = (next: KindFilter) => {
    setKind(next);
    if (next !== 'study') {
      setSubjectId('');
      setSourceId('');
    }
  };

  const clearFilters = () => {
    changeKind('all');
    setFrom('');
    setTo('');
  };

  const onDelete = async (entry: HistoryEntry) => {
    const uid = user.uid;
    switch (entry.source) {
      case 'session':
        if (!window.confirm('Bu oturumu sil?')) return;
        await deleteSession(uid, entry.session.id);
        break;
      case 'exam': {
        const { exam } = entry;
        const label = exam.name
          ? `"${exam.name}"`
          : exam.takenAt.toDate().toLocaleDateString('tr-TR');
        if (!window.confirm(`${label} denemesini sil?`)) return;
        await deleteExam(uid, exam.id);
        break;
      }
      case 'workout': {
        const { workout } = entry;
        if (!window.confirm(`"${workout.name}" antrenmanı silinsin mi?`)) return;
        await deleteWorkout(uid, workout.id);
        // Takvimdeki plan yeniden "yapılmadı" olur; plan silinmişse sorun değil.
        if (workout.planId) await unlinkWorkoutPlan(uid, workout.planId).catch(() => {});
        break;
      }
      case 'activityLog': {
        const { log } = entry;
        if (!window.confirm('Bu kayıt silinsin mi?')) return;
        await deleteActivityLog(uid, log.id);
        if (log.planId) await unlinkActivityPlan(uid, log.planId).catch(() => {});
        break;
      }
    }
  };

  const loading =
    loadingSessions || loadingExams || loadingWorkouts || loadingLogs || loadingActivities;
  const hasFilters = kind !== 'all' || !!from || !!to || !!subjectId || !!sourceId;
  const remaining = filtered.length - shownCount;
  const kindOptions: { value: KindFilter; label: string; count: number }[] = [
    { value: 'all', label: 'Tümü', count: inRange.length },
    ...HISTORY_KINDS.map((k) => ({ value: k, label: HISTORY_KIND_LABEL[k], count: counts[k] })),
  ];

  return (
    <div>
      <div className="mb-6 space-y-3">
        <div role="group" aria-label="Kayıt türü" className="flex flex-wrap gap-2">
          {kindOptions.map((opt) => {
            const on = kind === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => changeKind(opt.value)}
                aria-pressed={on}
                className={on ? CHIP_ON : CHIP_OFF}
              >
                {opt.label}
                <span className="text-xs tabular-nums opacity-70">{opt.count}</span>
              </button>
            );
          })}
        </div>

        <div className="grid gap-2 sm:grid-cols-2 sm:gap-3 lg:grid-cols-4">
          <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
            <span className="w-12 shrink-0">Baş.</span>
            <input
              type="date"
              value={from}
              max={to || undefined}
              onChange={(e) => setFrom(e.target.value)}
              className={`${inputBase} min-w-0 flex-1`}
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
            <span className="w-12 shrink-0">Bitiş</span>
            <input
              type="date"
              value={to}
              min={from || undefined}
              onChange={(e) => setTo(e.target.value)}
              className={`${inputBase} min-w-0 flex-1`}
            />
          </label>
          {kind === 'study' && (
            <>
              <SubjectSelect
                subjects={subjects}
                value={subjectId}
                onChange={setSubjectId}
                includeAll
              />
              <SourceSelect sources={sources} value={sourceId} onChange={setSourceId} includeAll />
            </>
          )}
        </div>
      </div>

      {loading ? (
        <div className="space-y-6" aria-busy="true" aria-label="Yükleniyor">
          {[0, 1].map((i) => (
            <div key={i} className="space-y-2">
              <div className="h-4 w-40 rounded bg-slate-200/70 animate-pulse dark:bg-slate-800" />
              <div className="h-44 rounded-2xl bg-slate-200/60 animate-pulse dark:bg-slate-800" />
            </div>
          ))}
        </div>
      ) : all.length === 0 ? (
        <div className={`${CARD} border-dashed p-8 text-center`}>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Henüz kayıt yok. Çalışma oturumları, denemeler, antrenmanlar ve hobi kayıtları
            eklendikçe burada gün gün birikir.
          </p>
        </div>
      ) : filtered.length === 0 ? (
        <div className={`${CARD} border-dashed p-8 text-center`}>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Seçili filtrelerle kayıt bulunamadı.
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className={`mt-3 text-sm font-medium text-brand-600 hover:text-brand-700 rounded px-2 py-1 ${pressable} ${focusRing} dark:text-brand-300`}
            >
              Filtreleri temizle
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="space-y-6">
            {visibleDays.map((day) => {
              const heading = dayHeading(day.date);
              return (
                <section key={day.key} aria-labelledby={`gecmis-${day.key}`}>
                  <div className="mb-2 flex items-baseline justify-between gap-3 px-1">
                    <h2
                      id={`gecmis-${day.key}`}
                      className="text-sm font-semibold text-slate-800 dark:text-slate-100"
                    >
                      {heading.primary}
                      <span className="ml-2 font-normal text-slate-500 dark:text-slate-400">
                        {heading.secondary}
                      </span>
                    </h2>
                    {day.trackedSec > 0 && (
                      <span
                        title="Günün toplam süresi"
                        className="shrink-0 text-xs tabular-nums text-slate-500 dark:text-slate-400"
                      >
                        {formatHours(day.trackedSec)}
                      </span>
                    )}
                  </div>
                  <ul className={`${CARD} divide-y divide-slate-100 dark:divide-slate-700/70`}>
                    {day.entries.map((entry) => (
                      <HistoryRow
                        key={entry.key}
                        entry={entry}
                        showKind={kind === 'all'}
                        open={openKey === entry.key}
                        onToggle={() =>
                          setOpenKey((prev) => (prev === entry.key ? null : entry.key))
                        }
                        onDelete={() => void onDelete(entry)}
                        lookup={lookup}
                      />
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>

          {remaining > 0 && (
            <button
              type="button"
              onClick={() => setLimit((n) => n + PAGE)}
              className={`mt-4 w-full py-3 text-sm font-medium text-brand-600 hover:underline rounded-lg ${focusRing} dark:text-brand-400`}
            >
              Daha fazla göster ({remaining})
            </button>
          )}
        </>
      )}
    </div>
  );
}

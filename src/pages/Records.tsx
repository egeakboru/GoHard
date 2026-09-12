import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useStatsSessions } from '../hooks/useStatsSessions';
import { useStatsSettings } from '../hooks/useStatsSettings';
import { useSubjects } from '../hooks/useSubjects';
import RecordTiles, { PeriodRecordTiles } from '../components/stats/RecordTiles';
import { computeRecords } from '../lib/records';
import { buildSubjectColorMap, FALLBACK_COLOR } from '../lib/colors';
import { EXAM_SUBJECT_ID } from '../lib/exams';

const CARD = 'bg-white border border-slate-200 rounded-2xl p-5 dark:bg-slate-800 dark:border-slate-700';
const CARD_TITLE = 'text-sm font-semibold text-slate-700 mb-3 dark:text-slate-200';

export default function Records() {
  const { sessions, loading } = useStatsSessions();
  const { subjects } = useSubjects();
  const { settings } = useStatsSettings();
  const [detailed, setDetailed] = useState(false);

  const summary = useMemo(() => computeRecords(sessions), [sessions]);
  const colorMap = useMemo<Record<string, string>>(
    () => ({ ...buildSubjectColorMap(subjects), [EXAM_SUBJECT_ID]: settings.examColor }),
    [subjects, settings.examColor],
  );
  const subjectName = (id: string) =>
    id === EXAM_SUBJECT_ID
      ? 'Deneme'
      : subjects.find((s) => s.id === id)?.name ?? 'Bilinmeyen ders';

  const empty = !summary.allTime.studyTime && !summary.allTime.questions;

  return (
    <div className="max-w-3xl mx-auto px-4 py-8">
      <Link
        to="/"
        className="inline-flex items-center gap-1 text-sm text-brand-700 hover:text-brand-800 dark:text-brand-300 dark:hover:text-brand-200 hover:underline underline-offset-2 rounded px-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        ← İstatistiklere dön
      </Link>

      <h1 className="text-2xl font-bold mt-3 mb-1 dark:text-slate-100">🏆 Rekorlar</h1>
      <p className="text-slate-500 mb-1 dark:text-slate-400">
        En iyi günlerin, haftaların ve ayların.
      </p>
      <p className="text-xs text-slate-400 mb-6 dark:text-slate-500">
        Ders dinleme süresi rekorlara yarım sayılır; okul ve dershanede yalnızca derste geçen süre.
      </p>

      {loading ? (
        <p className="text-slate-500 dark:text-slate-400">Yükleniyor…</p>
      ) : empty ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-slate-500 dark:bg-slate-800 dark:border-slate-700 dark:text-slate-400">
          Henüz rekor yok. Çalışmaya başlayınca en iyi günlerin burada görünecek.
        </div>
      ) : (
        <>
          <div className="grid gap-4 mb-4 sm:grid-cols-3">
            <section className={CARD}>
              <h2 className={CARD_TITLE}>Bu Hafta</h2>
              <RecordTiles data={summary.week} />
            </section>
            <section className={CARD}>
              <h2 className={CARD_TITLE}>Bu Ay</h2>
              <RecordTiles data={summary.month} />
            </section>
            <section className={CARD}>
              <h2 className={CARD_TITLE}>Tüm Zamanlar</h2>
              <RecordTiles data={summary.allTime} />
            </section>
          </div>

          <div className="grid gap-4 mb-8 sm:grid-cols-2">
            <section className={CARD}>
              <h2 className={CARD_TITLE}>En çok çalışılan hafta</h2>
              <PeriodRecordTiles data={summary.bestWeek} kind="week" />
            </section>
            <section className={CARD}>
              <h2 className={CARD_TITLE}>En çok çalışılan ay</h2>
              <PeriodRecordTiles data={summary.bestMonth} kind="month" />
            </section>
          </div>

          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Ders bazında
            </h2>
            <button
              type="button"
              onClick={() => setDetailed((v) => !v)}
              className="text-xs px-2.5 py-1 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-700/50 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              {detailed ? '← Gizle' : 'Detaylı bak'}
            </button>
          </div>

          {!detailed ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Her ders için ayrı rekorları görmek için <strong>Detaylı bak</strong>’a dokun.
            </p>
          ) : summary.bySubject.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">Ders bazında rekor yok.</p>
          ) : (
            <div className="space-y-4">
              {summary.bySubject.map((sr) => (
                <section key={sr.subjectId} className={CARD}>
                  <div className="flex items-center gap-2 mb-3">
                    <span
                      className="w-3 h-3 rounded-full shrink-0"
                      style={{ backgroundColor: colorMap[sr.subjectId] || FALLBACK_COLOR }}
                    />
                    <h3 className="font-semibold dark:text-slate-100 truncate">
                      {subjectName(sr.subjectId)}
                    </h3>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                        Bu Hafta
                      </p>
                      <RecordTiles data={sr.week} />
                    </div>
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                        Bu Ay
                      </p>
                      <RecordTiles data={sr.month} />
                    </div>
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                        Tüm Zamanlar
                      </p>
                      <RecordTiles data={sr.allTime} />
                    </div>
                  </div>
                </section>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}

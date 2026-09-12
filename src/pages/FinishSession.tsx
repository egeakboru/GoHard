import { useMemo, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Timestamp } from 'firebase/firestore';
import { useAuth } from '../auth/AuthContext';
import { useSubjects } from '../hooks/useSubjects';
import { useSources } from '../hooks/useSources';
import { useTutors } from '../hooks/useTutors';
import { useStatsSettings } from '../hooks/useStatsSettings';
import SubjectSelect from '../components/SubjectSelect';
import SourceSelect from '../components/SourceSelect';
import TutorSelect from '../components/TutorSelect';
import LecturePlacePicker from '../components/LecturePlacePicker';
import LessonPicker from '../components/LessonPicker';
import ExamEntryFields from '../components/exams/ExamEntryFields';
import { addExam, saveLectureLessons, saveSession } from '../lib/db';
import {
  lessonCountTotal,
  lessonList,
  lessonMinutesFor,
  type LessonCounts,
} from '../lib/lessons';
import { formatDuration, formatHours } from '../lib/time';
import { inputBase, pressable, focusRingNeutral } from '../lib/ui';
import {
  LECTURE_PLACE_LABEL,
  SESSION_TYPE_LABEL,
  isPrivateLesson,
  isQuestionTopic,
  placeHasLessons,
  typeHasQuestions,
  type ExamKind,
  type ExamPlace,
  type LecturePlace,
  type PauseInterval,
  type SessionPauseRecord,
  type SessionType,
} from '../types';

interface NavState {
  type: SessionType;
  startedAtMs: number;
  endedAtMs: number;
  durationSec: number;
  pauses?: PauseInterval[];
}

const LABEL = 'block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200';

export default function FinishSession() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const loc = useLocation();
  const state = loc.state as NavState | null;

  const { subjects } = useSubjects();
  const { sources } = useSources();
  const { tutors } = useTutors();
  const { settings } = useStatsSettings();
  const [lecturePlace, setLecturePlace] = useState<LecturePlace | null>(null);
  const [lessons, setLessons] = useState<LessonCounts>({});
  const [examKind, setExamKind] = useState<ExamKind>('tyt');
  const [examPlace, setExamPlace] = useState<ExamPlace>('home');
  const [examName, setExamName] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [topicSourceId, setTopicSourceId] = useState('');
  const [tutorId, setTutorId] = useState('');
  const [questionCount, setQuestionCount] = useState('');
  const [correctCount, setCorrectCount] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const durationLabel = useMemo(
    () => (state ? formatDuration(state.durationSec) : ''),
    [state],
  );

  if (!state) return <Navigate to="/" replace />;

  const isQuestion = typeHasQuestions(state.type);
  const isLecture = isPrivateLesson(state.type);
  const isMock = state.type === 'mock';
  const isCombined = isQuestionTopic(state.type);
  // Okul ve dershanede tek ders yerine ders ders sayı girilir.
  const lessonPlace = isLecture && placeHasLessons(lecturePlace) ? lecturePlace : null;
  const lessonMin = lessonPlace ? lessonMinutesFor(lessonPlace, settings) : 0;
  const pauseRecords: SessionPauseRecord[] = (state.pauses ?? [])
    .filter((p) => p.resumedAt !== null)
    .map((p) => ({
      pausedAt: Timestamp.fromMillis(p.pausedAt),
      resumedAt: Timestamp.fromMillis(p.resumedAt as number),
    }));

  const run = async (save: () => Promise<unknown>, next: string) => {
    setBusy(true);
    setError(null);
    try {
      await save();
      navigate(next);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Kaydedilemedi');
    } finally {
      setBusy(false);
    }
  };

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const uid = user.uid;
    const startedAt = new Date(state.startedAtMs);
    const endedAt = new Date(state.endedAtMs);

    if (isMock) {
      // Deneme tek yerde tutulur: Deneme sayfasına düşer, istatistiğe oradan yansır.
      await run(
        () =>
          addExam(uid, {
            kind: examKind,
            place: examPlace,
            name: examName,
            takenAt: startedAt,
            results: {},
            note,
            syncStats: true,
            durationSec: state.durationSec,
            startedAt,
            endedAt,
          }),
        '/exams',
      );
      return;
    }

    if (lessonPlace) {
      const list = lessonList(lessons);
      if (list.length === 0) return setError('En az bir ders seç.');
      const lessonSec = lessonCountTotal(lessons) * lessonMin * 60;
      if (lessonSec > state.durationSec) {
        return setError(
          `Ders süresi (${formatHours(lessonSec)}) oturum süresini (${formatHours(state.durationSec)}) aşıyor.`,
        );
      }
      await run(
        () =>
          saveLectureLessons(
            uid,
            {
              type: state.type,
              entryMode: 'timer',
              startedAt,
              endedAt,
              note,
              pauses: pauseRecords.length > 0 ? pauseRecords : undefined,
              lecturePlace: lessonPlace,
            },
            list,
            lessonMin,
          ),
        '/manage?tab=history',
      );
      return;
    }

    if (!subjectId) return setError('Lütfen ders seç.');
    const q = isQuestion ? Number(questionCount || 0) : undefined;
    const c = isQuestion ? Number(correctCount || 0) : undefined;
    if (isQuestion && q !== undefined && c !== undefined && c > q) {
      return setError('Doğru sayısı, soru sayısından büyük olamaz.');
    }
    await run(
      () =>
        saveSession(uid, {
          type: state.type,
          entryMode: 'timer',
          subjectId,
          sourceId: sourceId || undefined,
          topicSourceId: isCombined && topicSourceId ? topicSourceId : undefined,
          startedAt,
          endedAt,
          durationSec: state.durationSec,
          questionCount: q,
          correctCount: c,
          note,
          pauses: pauseRecords.length > 0 ? pauseRecords : undefined,
          lecturePlace: isLecture && lecturePlace ? lecturePlace : undefined,
          tutorId: isLecture && lecturePlace === 'private' && tutorId ? tutorId : undefined,
        }),
      '/manage?tab=history',
    );
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm dark:bg-slate-800 dark:border-slate-700">
        <h1 className="text-2xl font-bold mb-1 dark:text-slate-100">Oturumu Kaydet</h1>
        <p className="text-slate-500 mb-6 dark:text-slate-400">
          {SESSION_TYPE_LABEL[state.type]} · Süre:{' '}
          <strong className="dark:text-slate-200">{durationLabel}</strong>
          {pauseRecords.length > 0 && (
            <span className="block text-xs mt-1">
              {pauseRecords.length} mola hariç tutuldu.
            </span>
          )}
        </p>

        <form onSubmit={onSubmit} className="space-y-4">
          {isMock ? (
            <ExamEntryFields
              kind={examKind}
              onKindChange={setExamKind}
              place={examPlace}
              onPlaceChange={setExamPlace}
              name={examName}
              onNameChange={setExamName}
            />
          ) : (
            <>
              {/* Ders dinlemede sıra: yer (opsiyonel) → ders(ler) → özel dersse hoca. */}
              {isLecture && (
                <LecturePlacePicker value={lecturePlace} onChange={setLecturePlace} />
              )}

              {lessonPlace ? (
                <LessonPicker
                  subjects={subjects}
                  value={lessons}
                  onChange={setLessons}
                  lessonMin={lessonMin}
                  spanSec={state.durationSec}
                  placeLabel={LECTURE_PLACE_LABEL[lessonPlace]}
                />
              ) : (
                <div>
                  <label className={LABEL}>Ders</label>
                  <SubjectSelect subjects={subjects} value={subjectId} onChange={setSubjectId} required />
                  {subjects.length === 0 && (
                    <p className="text-xs text-slate-500 mt-1 dark:text-slate-400">
                      Henüz ders eklenmedi. Önce <a href="/manage?tab=library" className="underline">Yönet</a> sayfasından ekle.
                    </p>
                  )}
                </div>
              )}

              {isLecture ? (
                lecturePlace === 'private' ? (
                  <div>
                    <label className={LABEL}>Hoca</label>
                    <TutorSelect tutors={tutors} value={tutorId} onChange={setTutorId} />
                    {tutors.length === 0 && (
                      <p className="text-xs text-slate-500 mt-1 dark:text-slate-400">
                        Henüz hoca eklenmedi. <a href="/manage?tab=library" className="underline">Yönet</a> sayfasından ekleyebilirsin.
                      </p>
                    )}
                  </div>
                ) : null
              ) : isCombined ? (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL}>Kaynak (Soru)</label>
                    <SourceSelect sources={sources} value={sourceId} onChange={setSourceId} subjectId={subjectId} />
                  </div>
                  <div>
                    <label className={LABEL}>Kaynak (Konu)</label>
                    <SourceSelect sources={sources} value={topicSourceId} onChange={setTopicSourceId} subjectId={subjectId} />
                  </div>
                </div>
              ) : (
                <div>
                  <label className={LABEL}>Kaynak {isQuestion ? '' : '(opsiyonel)'}</label>
                  <SourceSelect sources={sources} value={sourceId} onChange={setSourceId} subjectId={subjectId} />
                </div>
              )}

              {isQuestion && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={LABEL}>Soru Sayısı</label>
                    <input
                      type="number"
                      min={0}
                      value={questionCount}
                      onChange={(e) => setQuestionCount(e.target.value)}
                      className={inputBase}
                    />
                  </div>
                  <div>
                    <label className={LABEL}>Doğru</label>
                    <input
                      type="number"
                      min={0}
                      value={correctCount}
                      onChange={(e) => setCorrectCount(e.target.value)}
                      className={inputBase}
                    />
                  </div>
                </div>
              )}
            </>
          )}

          <div>
            <label className={LABEL}>Not (opsiyonel)</label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              rows={2}
              className={inputBase}
            />
          </div>

          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex gap-3">
            <button
              type="submit"
              disabled={busy}
              className="bg-brand-600 hover:bg-brand-700 disabled:opacity-60 text-white font-medium px-6 py-2.5 rounded-xl transition-[transform,background-color] duration-150 ease-out-quart active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
            >
              {busy ? 'Kaydediliyor…' : 'Kaydet'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (confirm('Bu oturumu kaydetmeden çık?')) navigate('/');
              }}
              className={`text-slate-600 hover:bg-slate-100 px-4 py-2.5 rounded-xl ${pressable} ${focusRingNeutral} dark:text-slate-300 dark:hover:bg-slate-700`}
            >
              Vazgeç
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

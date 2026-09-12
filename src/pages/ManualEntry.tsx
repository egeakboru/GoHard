import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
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
import { OFFICIAL_DURATION_MIN } from '../lib/exams';
import {
  lessonCountTotal,
  lessonList,
  lessonMinutesFor,
  type LessonCounts,
} from '../lib/lessons';
import { formatDuration, formatHours } from '../lib/time';
import {
  LECTURE_PLACE_LABEL,
  typeHasQuestions,
  isPrivateLesson,
  isQuestionTopic,
  placeHasLessons,
  type ExamKind,
  type ExamPlace,
  type LecturePlace,
  type SessionType,
} from '../types';
import { inputBase, pressable, focusRing, focusRingNeutral } from '../lib/ui';

type TimeMode = 'duration' | 'range' | 'school';

const LABEL = 'block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200';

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
  const { tutors } = useTutors();
  const { settings } = useStatsSettings();

  const [type, setType] = useState<SessionType>('question');
  const [lecturePlace, setLecturePlace] = useState<LecturePlace | null>(null);
  const [lessons, setLessons] = useState<LessonCounts>({});
  const [examKind, setExamKind] = useState<ExamKind>('tyt');
  const [examPlace, setExamPlace] = useState<ExamPlace>('home');
  const [examName, setExamName] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [topicSourceId, setTopicSourceId] = useState('');
  const [tutorId, setTutorId] = useState('');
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

  const isQuestion = typeHasQuestions(type);
  const isLecture = isPrivateLesson(type);
  const isMock = type === 'mock';
  const isCombined = isQuestionTopic(type);
  const lessonPlace = isLecture && placeHasLessons(lecturePlace) ? lecturePlace : null;
  const lessonMin = lessonPlace ? lessonMinutesFor(lessonPlace, settings) : 0;
  const lessonSec = lessonPlace ? lessonCountTotal(lessons) * lessonMin * 60 : 0;
  // "Okul" süre modu soru çözümü içindir; ders dinlemedeki ve denemedeki "Okul"
  // yeriyle karışmasın diye o türlerde gösterilmez.
  const showSchoolMode = !isLecture && !isMock;

  const pickType = (next: SessionType) => {
    setType(next);
    if ((isPrivateLesson(next) || next === 'mock') && timeMode === 'school') {
      setTimeMode('duration');
    }
  };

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

  // Ders seçicide "boş kalan süre"yi göstermek için bilinen toplam süre.
  const knownSpanSec =
    timeMode === 'range' ? rangeDurationSec : Number(minutes) > 0 ? Number(minutes) * 60 : null;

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
    if (!isMock && !lessonPlace && !subjectId) return setError('Ders seç.');
    if (isQuestion && !isMock && Number(correctCount || 0) > Number(questionCount || 0)) {
      return setError('Doğru, soru sayısından büyük olamaz.');
    }

    let durationSec: number;
    let startedAt: Date;
    let endedAt: Date;
    const atSchool = timeMode === 'school';

    if (timeMode === 'school') {
      if (!isQuestion) {
        return setError('Okul modu sadece soru çözen türler için kullanılabilir.');
      }
      if (Number(questionCount || 0) <= 0) {
        return setError('En az 1 soru gir.');
      }
      // Süre çalışma toplamına sayılmasın: 0 sn, ama soru/doğru kaydedilsin.
      durationSec = 0;
      startedAt = new Date(`${date}T12:00:00`);
      endedAt = new Date(startedAt.getTime());
    } else if (timeMode === 'range') {
      if (!startTime || !endTime) return setError('Başlangıç ve bitiş saatini gir.');
      if (rangeDurationSec === null || rangeDurationSec <= 0) {
        return setError('Geçerli bir saat aralığı gir.');
      }
      startedAt = new Date(`${date}T${startTime}:00`);
      endedAt = new Date(startedAt.getTime() + rangeDurationSec * 1000);
      durationSec = rangeDurationSec;
    } else {
      const mins = Number(minutes);
      if (mins > 0) durationSec = Math.round(mins * 60);
      else if (isMock) durationSec = OFFICIAL_DURATION_MIN[examKind] * 60;
      else if (lessonSec > 0) durationSec = lessonSec;
      else return setError('Geçerli bir süre gir.');
      endedAt = new Date(`${date}T12:00:00`);
      startedAt = new Date(endedAt.getTime() - durationSec * 1000);
    }

    if (isMock) {
      const ranged = timeMode === 'range';
      await run(
        () =>
          addExam(uid, {
            kind: examKind,
            place: examPlace,
            name: examName,
            takenAt: new Date(`${date}T12:00:00`),
            results: {},
            note,
            syncStats: true,
            durationSec,
            startedAt: ranged ? startedAt : null,
            endedAt: ranged ? endedAt : null,
          }),
        '/exams',
      );
      return;
    }

    if (lessonPlace) {
      const list = lessonList(lessons);
      if (list.length === 0) return setError('En az bir ders seç.');
      if (lessonSec > durationSec) {
        return setError(
          `Ders süresi (${formatHours(lessonSec)}) girilen süreyi (${formatHours(durationSec)}) aşıyor.`,
        );
      }
      await run(
        () =>
          saveLectureLessons(
            uid,
            { type, entryMode: 'manual', startedAt, endedAt, note, lecturePlace: lessonPlace },
            list,
            lessonMin,
          ),
        '/manage?tab=history',
      );
      return;
    }

    await run(
      () =>
        saveSession(uid, {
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
          lecturePlace: isLecture && lecturePlace ? lecturePlace : undefined,
          tutorId: isLecture && lecturePlace === 'private' && tutorId ? tutorId : undefined,
          topicSourceId: isCombined && topicSourceId ? topicSourceId : undefined,
          atSchool: atSchool || undefined,
        }),
      '/manage?tab=history',
    );
  };

  const minutesPlaceholder = isMock
    ? `Süre (dakika) · boşsa ${OFFICIAL_DURATION_MIN[examKind]}`
    : lessonSec > 0
      ? `Süre (dakika) · boşsa ${Math.round(lessonSec / 60)}`
      : 'Süre (dakika)';

  const modeBtn = (mode: TimeMode) =>
    `py-2 rounded-md text-sm font-medium ${pressable} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 ${
      timeMode === mode
        ? 'bg-white shadow-sm text-slate-900 dark:bg-slate-800 dark:text-slate-100'
        : 'text-slate-500 dark:text-slate-400'
    }`;

  return (
    <div className="max-w-2xl mx-auto px-4 py-8">
      <div className="bg-white border border-slate-200 rounded-2xl p-8 shadow-sm dark:bg-slate-800 dark:border-slate-700">
        <h1 className="text-2xl font-bold mb-1 dark:text-slate-100">Manuel / Ekstra Giriş</h1>
        <p className="text-slate-500 mb-6 dark:text-slate-400">Oturum başlatmadan kaydet.</p>

        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <TypeBox value="question" picked={type} onPick={pickType} title="Soru Çözümü" />
            <TypeBox value="topic" picked={type} onPick={pickType} title="Konu Çalışma" />
            <TypeBox value="questionTopic" picked={type} onPick={pickType} title="Soru + Konu" />
            <TypeBox value="mock" picked={type} onPick={pickType} title="Deneme" />
            <TypeBox value="review" picked={type} onPick={pickType} title="Yanlış Kontrol" />
            <TypeBox value="private" picked={type} onPick={pickType} title="Ders Dinleme" />
          </div>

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
                  spanSec={knownSpanSec}
                  placeLabel={LECTURE_PLACE_LABEL[lessonPlace]}
                />
              ) : (
                <div>
                  <label className={LABEL}>Ders</label>
                  <SubjectSelect subjects={subjects} value={subjectId} onChange={setSubjectId} required />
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
                  <label className={LABEL}>Kaynak (opsiyonel)</label>
                  <SourceSelect sources={sources} value={sourceId} onChange={setSourceId} subjectId={subjectId} />
                </div>
              )}
            </>
          )}

          <div>
            <label className={LABEL}>Tarih</label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={inputBase}
              required
            />
          </div>

          {/* Zaman giriş yöntemi */}
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2 dark:text-slate-200">Süre nasıl?</label>
            <div
              className={`grid ${showSchoolMode ? 'grid-cols-3' : 'grid-cols-2'} gap-1 bg-slate-100 p-1 rounded-lg mb-3 dark:bg-slate-700`}
            >
              <button type="button" onClick={() => setTimeMode('duration')} className={modeBtn('duration')}>
                Dakika
              </button>
              <button type="button" onClick={() => setTimeMode('range')} className={modeBtn('range')}>
                Saat aralığı
              </button>
              {showSchoolMode && (
                <button
                  type="button"
                  onClick={() => {
                    // Okul modu sadece soru çözen türler için anlamlı; gerekirse türü otomatik 'question' yap.
                    if (!isQuestion) setType('question');
                    setTimeMode('school');
                  }}
                  className={modeBtn('school')}
                  title="Okulda çözüldü: süre çalışma toplamına eklenmez, sadece sorular sayılır."
                >
                  Okul
                </button>
              )}
            </div>

            {timeMode === 'school' ? (
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-500/10 dark:text-amber-200">
                <strong>Okul modu:</strong> Süre çalışma toplamına sayılmaz, sadece soru ve doğru
                sayısı kaydedilir. (Aşağıdan soru sayısını gir.)
              </div>
            ) : timeMode === 'duration' ? (
              <input
                type="number"
                min={1}
                value={minutes}
                onChange={(e) => setMinutes(e.target.value)}
                placeholder={minutesPlaceholder}
                className={inputBase}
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
                      className={inputBase}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-500 mb-1 dark:text-slate-400">Bitiş</label>
                    <input
                      type="time"
                      value={endTime}
                      onChange={(e) => setEndTime(e.target.value)}
                      className={inputBase}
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

          {isQuestion && !isMock && (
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
              onClick={() => navigate('/')}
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
      aria-pressed={active}
      className={`rounded-xl border-2 p-3 font-medium ${pressable} ${focusRing} ${
        active
          ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300'
          : 'border-slate-200 hover:border-slate-300 text-slate-700 dark:border-slate-700 dark:hover:border-slate-600 dark:text-slate-200'
      }`}
    >
      {title}
    </button>
  );
}

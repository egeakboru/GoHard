import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  SessionType,
  EntryMode,
  CalendarFeature,
  SessionPauseRecord,
  ExamKind,
  ExamPlace,
  ExamResult,
  LecturePlace,
  StatsSettings,
  Activity,
  ActivityCategory,
  ActivityMetric,
  GoalMode,
  GoalPeriod,
  MetricAggregation,
  MetricValue,
  MuscleGroup,
  SessionEntry,
  TemplateItem,
} from '../types';
import { typeHasQuestions, isQuestionTopic, clampCompletion, placeHasRank } from '../types';
import { cleanEntries } from './workout';

export const userCol = (uid: string, name: string) =>
  collection(db, 'users', uid, name);

export const userDoc = (uid: string, name: string, id: string) =>
  doc(db, 'users', uid, name, id);

export async function addSubject(uid: string, name: string, color?: string) {
  const payload: Record<string, unknown> = {
    name: name.trim(),
    createdAt: serverTimestamp(),
  };
  if (color) payload.color = color;
  return addDoc(userCol(uid, 'subjects'), payload);
}

export async function updateSubjectColor(uid: string, id: string, color: string) {
  return updateDoc(userDoc(uid, 'subjects', id), { color });
}

export async function deleteSubject(uid: string, id: string) {
  return deleteDoc(userDoc(uid, 'subjects', id));
}

export async function addSource(uid: string, name: string, subjectId?: string) {
  return addDoc(userCol(uid, 'sources'), {
    name: name.trim(),
    subjectId: subjectId ?? null,
    createdAt: serverTimestamp(),
  });
}

export async function deleteSource(uid: string, id: string) {
  return deleteDoc(userDoc(uid, 'sources', id));
}

// --- Hocalar (Özel Ders) ---

export async function addTutor(uid: string, name: string, color?: string) {
  const payload: Record<string, unknown> = {
    name: name.trim(),
    createdAt: serverTimestamp(),
  };
  if (color) payload.color = color;
  return addDoc(userCol(uid, 'tutors'), payload);
}

export async function updateTutorColor(uid: string, id: string, color: string) {
  return updateDoc(userDoc(uid, 'tutors', id), { color });
}

export async function deleteTutor(uid: string, id: string) {
  return deleteDoc(userDoc(uid, 'tutors', id));
}

export interface SaveSessionInput {
  type: SessionType;
  entryMode: EntryMode;
  subjectId: string;
  sourceId?: string;
  topicSourceId?: string;
  startedAt: Date;
  endedAt: Date;
  durationSec: number;
  questionCount?: number;
  correctCount?: number;
  note?: string;
  pauses?: SessionPauseRecord[];
  lecturePlace?: LecturePlace;
  tutorId?: string;
  lessonCount?: number;
  lectureGroupId?: string;
  atSchool?: boolean;
}

function sessionPayload(input: SaveSessionInput): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    type: input.type,
    entryMode: input.entryMode,
    subjectId: input.subjectId,
    startedAt: Timestamp.fromDate(input.startedAt),
    endedAt: Timestamp.fromDate(input.endedAt),
    durationSec: input.durationSec,
    createdAt: serverTimestamp(),
  };
  if (input.sourceId) payload.sourceId = input.sourceId;
  if (isQuestionTopic(input.type) && input.topicSourceId) {
    payload.topicSourceId = input.topicSourceId;
  }
  if (typeHasQuestions(input.type)) {
    payload.questionCount = input.questionCount ?? 0;
    payload.correctCount = input.correctCount ?? 0;
  }
  if (input.note && input.note.trim()) payload.note = input.note.trim();
  if (input.pauses && input.pauses.length > 0) payload.pauses = input.pauses;
  if (input.type === 'private' && input.lecturePlace) payload.lecturePlace = input.lecturePlace;
  if (input.type === 'private' && input.tutorId) payload.tutorId = input.tutorId;
  if (input.type === 'private' && input.lessonCount) payload.lessonCount = input.lessonCount;
  if (input.type === 'private' && input.lectureGroupId) {
    payload.lectureGroupId = input.lectureGroupId;
  }
  if (input.atSchool) payload.atSchool = true;
  return payload;
}

export async function saveSession(uid: string, input: SaveSessionInput) {
  return addDoc(userCol(uid, 'sessions'), sessionPayload(input));
}

/**
 * Okul/dershane günü: her ders ayrı oturum olarak tek seferde (atomik) yazılır.
 * Hepsi aynı zaman aralığını ve grup kimliğini taşır; her kaydın süresi yalnızca
 * kendi ders sayısı × ders süresidir, teneffüsler hiçbir kayda yazılmaz.
 */
export async function saveLectureLessons(
  uid: string,
  base: Omit<SaveSessionInput, 'subjectId' | 'durationSec' | 'lessonCount' | 'lectureGroupId'>,
  lessons: { subjectId: string; count: number }[],
  lessonMin: number,
) {
  const batch = writeBatch(db);
  const refs = lessons.map(() => doc(userCol(uid, 'sessions')));
  const groupId = refs[0]?.id;
  lessons.forEach((lesson, i) => {
    batch.set(
      refs[i],
      sessionPayload({
        ...base,
        // Not tek kayıtta durur; geçmişte her derste tekrarlanmasın.
        note: i === 0 ? base.note : undefined,
        subjectId: lesson.subjectId,
        durationSec: lesson.count * lessonMin * 60,
        lessonCount: lesson.count,
        lectureGroupId: groupId,
      }),
    );
  });
  return batch.commit();
}

export async function deleteSession(uid: string, id: string) {
  return deleteDoc(userDoc(uid, 'sessions', id));
}

// --- Deneme Takibi (exams) ---

export interface SaveExamInput {
  kind: ExamKind;
  place: ExamPlace;
  name?: string;
  takenAt: Date;
  results: Record<string, ExamResult>;
  rank?: number;
  note?: string;
  /** Yalnızca yeni kayıtta verilir; düzenlemede eski değer korunur. */
  syncStats?: boolean;
  durationSec?: number;
  /** null → saat bilinmiyor (takenAt'e göre yerleşir); undefined → dokunulmaz. */
  startedAt?: Date | null;
  endedAt?: Date | null;
}

// Sıralama yalnızca kurum denemesinde saklanır; ev seçilirse düşürülür.
function examPayload(input: SaveExamInput): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    kind: input.kind,
    place: input.place,
    takenAt: Timestamp.fromDate(input.takenAt),
    results: input.results,
    name: input.name && input.name.trim() ? input.name.trim() : null,
    rank:
      placeHasRank(input.place) && input.rank != null && input.rank > 0 ? input.rank : null,
    note: input.note && input.note.trim() ? input.note.trim() : null,
  };
  if (input.syncStats !== undefined) payload.syncStats = input.syncStats;
  if (input.durationSec !== undefined) payload.durationSec = input.durationSec;
  if (input.startedAt !== undefined) {
    payload.startedAt = input.startedAt ? Timestamp.fromDate(input.startedAt) : null;
  }
  if (input.endedAt !== undefined) {
    payload.endedAt = input.endedAt ? Timestamp.fromDate(input.endedAt) : null;
  }
  return payload;
}

export async function addExam(uid: string, input: SaveExamInput) {
  return addDoc(userCol(uid, 'exams'), {
    ...examPayload(input),
    createdAt: serverTimestamp(),
  });
}

export async function updateExam(uid: string, id: string, input: SaveExamInput) {
  return updateDoc(userDoc(uid, 'exams', id), examPayload(input));
}

export async function deleteExam(uid: string, id: string) {
  return deleteDoc(userDoc(uid, 'exams', id));
}

// --- Calendar: Şablonlar (EventTemplate) ---

export interface SaveEventTemplateInput {
  name: string;
  color?: string;
  features: CalendarFeature[];
}

export async function addEventTemplate(uid: string, input: SaveEventTemplateInput) {
  const payload: Record<string, unknown> = {
    name: input.name.trim(),
    features: input.features,
    createdAt: serverTimestamp(),
  };
  if (input.color) payload.color = input.color;
  return addDoc(userCol(uid, 'eventTemplates'), payload);
}

export async function updateEventTemplate(
  uid: string,
  id: string,
  patch: Partial<SaveEventTemplateInput>,
) {
  const data: Record<string, unknown> = {};
  if (patch.name !== undefined) data.name = patch.name.trim();
  if (patch.color !== undefined) data.color = patch.color || null;
  if (patch.features !== undefined) data.features = patch.features;
  return updateDoc(userDoc(uid, 'eventTemplates', id), data);
}

export async function deleteEventTemplate(uid: string, id: string) {
  return deleteDoc(userDoc(uid, 'eventTemplates', id));
}

// --- Calendar: Öğeler (Event instance & Task) ---

export interface SaveCalendarEventInput {
  templateId?: string;
  title?: string;
  selectedOptionIds: string[];
  note?: string;
  startsAt: Date;
  endsAt: Date;
  allDay?: boolean;
  color?: string;
}

export interface SaveCalendarTaskInput {
  title: string;
  note?: string;
  dueAt: Date;
  completed?: boolean;
  color?: string;
}

export async function addCalendarEvent(uid: string, input: SaveCalendarEventInput) {
  const payload: Record<string, unknown> = {
    kind: 'event',
    selectedOptionIds: input.templateId ? input.selectedOptionIds : [],
    startsAt: Timestamp.fromDate(input.startsAt),
    endsAt: Timestamp.fromDate(input.endsAt),
    allDay: input.allDay ?? false,
    createdAt: serverTimestamp(),
  };
  if (input.templateId) payload.templateId = input.templateId;
  if (input.title && input.title.trim()) payload.title = input.title.trim();
  if (input.note && input.note.trim()) payload.note = input.note.trim();
  if (input.color) payload.color = input.color;
  return addDoc(userCol(uid, 'calendarItems'), payload);
}

export async function addCalendarTask(uid: string, input: SaveCalendarTaskInput) {
  const payload: Record<string, unknown> = {
    kind: 'task',
    title: input.title.trim(),
    dueAt: Timestamp.fromDate(input.dueAt),
    completed: input.completed ?? false,
    createdAt: serverTimestamp(),
  };
  if (input.note && input.note.trim()) payload.note = input.note.trim();
  if (input.color) payload.color = input.color;
  return addDoc(userCol(uid, 'calendarItems'), payload);
}

export async function updateCalendarEvent(
  uid: string,
  id: string,
  patch: Partial<SaveCalendarEventInput>,
) {
  const data: Record<string, unknown> = {};
  if (patch.templateId !== undefined) data.templateId = patch.templateId || null;
  if (patch.title !== undefined) data.title = patch.title.trim() || null;
  if (patch.selectedOptionIds !== undefined) data.selectedOptionIds = patch.selectedOptionIds;
  if (patch.note !== undefined) data.note = patch.note.trim() || null;
  if (patch.startsAt) data.startsAt = Timestamp.fromDate(patch.startsAt);
  if (patch.endsAt) data.endsAt = Timestamp.fromDate(patch.endsAt);
  if (patch.allDay !== undefined) data.allDay = patch.allDay;
  if (patch.color !== undefined) data.color = patch.color || null;
  return updateDoc(userDoc(uid, 'calendarItems', id), data);
}

export async function updateCalendarTask(
  uid: string,
  id: string,
  patch: Partial<SaveCalendarTaskInput>,
) {
  const data: Record<string, unknown> = {};
  if (patch.title !== undefined) data.title = patch.title.trim();
  if (patch.note !== undefined) data.note = patch.note.trim() || null;
  if (patch.dueAt) data.dueAt = Timestamp.fromDate(patch.dueAt);
  if (patch.color !== undefined) data.color = patch.color || null;
  if (patch.completed !== undefined) {
    data.completed = patch.completed;
    data.completedAt = patch.completed ? serverTimestamp() : null;
  }
  return updateDoc(userDoc(uid, 'calendarItems', id), data);
}

export async function setTaskCompleted(uid: string, id: string, completed: boolean) {
  return updateDoc(userDoc(uid, 'calendarItems', id), {
    completed,
    completedAt: completed ? serverTimestamp() : null,
  });
}

export async function deleteCalendarItem(uid: string, id: string) {
  return deleteDoc(userDoc(uid, 'calendarItems', id));
}

// --- Calendar: Ders Programı (planlanmış oturum) ---

export interface SaveCalendarStudyPlanInput {
  type: SessionType;
  subjectId: string;
  sourceId: string;
  topicSourceId?: string;
  questionCount?: number;
  correctCount?: number;
  note?: string;
  completion?: number;
  startsAt: Date;
  endsAt: Date;
  allDay?: boolean;
  color?: string;
}

export async function addCalendarStudyPlan(uid: string, input: SaveCalendarStudyPlanInput) {
  const payload: Record<string, unknown> = {
    kind: 'studyPlan',
    type: input.type,
    subjectId: input.subjectId,
    sourceId: input.sourceId,
    completion: clampCompletion(input.completion),
    startsAt: Timestamp.fromDate(input.startsAt),
    endsAt: Timestamp.fromDate(input.endsAt),
    allDay: input.allDay ?? false,
    createdAt: serverTimestamp(),
  };
  if (isQuestionTopic(input.type) && input.topicSourceId) {
    payload.topicSourceId = input.topicSourceId;
  }
  if (typeHasQuestions(input.type)) {
    if (input.questionCount != null) payload.questionCount = input.questionCount;
    if (input.correctCount != null) payload.correctCount = input.correctCount;
  }
  if (input.note && input.note.trim()) payload.note = input.note.trim();
  if (input.color) payload.color = input.color;
  return addDoc(userCol(uid, 'calendarItems'), payload);
}

// Form tam bir öğe gönderir → alanları tümüyle değiştir (gerekirse null'la).
export async function updateCalendarStudyPlan(
  uid: string,
  id: string,
  input: SaveCalendarStudyPlanInput,
) {
  const hasQ = typeHasQuestions(input.type);
  const data: Record<string, unknown> = {
    type: input.type,
    subjectId: input.subjectId,
    sourceId: input.sourceId,
    topicSourceId:
      isQuestionTopic(input.type) && input.topicSourceId ? input.topicSourceId : null,
    completion: clampCompletion(input.completion),
    startsAt: Timestamp.fromDate(input.startsAt),
    endsAt: Timestamp.fromDate(input.endsAt),
    allDay: input.allDay ?? false,
    questionCount: hasQ && input.questionCount != null ? input.questionCount : null,
    correctCount: hasQ && input.correctCount != null ? input.correctCount : null,
    note: input.note && input.note.trim() ? input.note.trim() : null,
    color: input.color || null,
  };
  return updateDoc(userDoc(uid, 'calendarItems', id), data);
}

// "Daha sonra" hızlı tamamlanma güncellemesi (detay modalından).
export async function setStudyPlanCompletion(uid: string, id: string, completion: number) {
  return updateDoc(userDoc(uid, 'calendarItems', id), {
    completion: clampCompletion(completion),
  });
}

// --- Haftalık Hedefler ---

export interface SaveWeeklyGoalsInput {
  questionCount: number;
  studyHours: number;
}

export async function setWeeklyGoals(uid: string, input: SaveWeeklyGoalsInput) {
  const ref = doc(db, 'users', uid, 'settings', 'weeklyGoals');
  return setDoc(
    ref,
    {
      questionCount: input.questionCount,
      studyHours: input.studyHours,
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  );
}

// --- İstatistik görünümü (okul/dershane ders süresi, grafik renkleri) ---

export async function setStatsSettings(uid: string, input: Partial<StatsSettings>) {
  const ref = doc(db, 'users', uid, 'settings', 'statsDisplay');
  return setDoc(ref, { ...input, updatedAt: serverTimestamp() }, { merge: true });
}

// --- Spor & Hobi: Aktivite tanımları ---

export interface SaveActivityInput {
  name: string;
  category: ActivityCategory;
  color?: string;
  metrics: ActivityMetric[];
  tracksDuration: boolean;
}

/**
 * Firestore dizi içindeki `undefined` alanları reddeder (ignoreUndefinedProperties
 * açık değil) → metrik nesnesi yazılmadan önce isteğe bağlı alanlardan arındırılır.
 * Burada `null`'a çevirmek yerine alanı tümüyle düşürüyoruz; tip tarafında
 * `unit?: string` olarak okunması için doğru olan bu.
 */
function cleanMetric(m: ActivityMetric): ActivityMetric {
  const out: ActivityMetric = {
    id: m.id,
    label: m.label.trim(),
    kind: m.kind,
    aggregation: m.aggregation,
  };
  const unit = m.unit?.trim();
  if (unit) out.unit = unit;
  if (m.kind === 'option' && m.options && m.options.length > 0) out.options = m.options;
  if (m.showInSummary) out.showInSummary = true;
  if (m.required) out.required = true;
  return out;
}

function activityPayload(input: SaveActivityInput): Record<string, unknown> {
  return {
    name: input.name.trim(),
    category: input.category,
    metrics: input.metrics.map(cleanMetric),
    tracksDuration: input.tracksDuration,
    color: input.color || null,
  };
}

export async function addActivity(uid: string, input: SaveActivityInput) {
  return addDoc(userCol(uid, 'activities'), {
    ...activityPayload(input),
    archived: false,
    createdAt: serverTimestamp(),
  });
}

export async function updateActivity(uid: string, id: string, input: SaveActivityInput) {
  return updateDoc(userDoc(uid, 'activities', id), activityPayload(input));
}

/**
 * İstatistik sekmesinden "nasıl özetlensin" seçimi. Firestore dizi elemanını
 * yerinde güncelleyemediği için metrik listesi bu tek değişiklikle yeniden yazılır.
 */
export async function setMetricAggregation(
  uid: string,
  activity: Activity,
  metricId: string,
  aggregation: MetricAggregation,
) {
  const metrics = (activity.metrics ?? []).map((m) =>
    cleanMetric(m.id === metricId ? { ...m, aggregation } : m),
  );
  return updateDoc(userDoc(uid, 'activities', activity.id), { metrics });
}

export async function setActivityArchived(uid: string, id: string, archived: boolean) {
  return updateDoc(userDoc(uid, 'activities', id), { archived });
}

export async function deleteActivity(uid: string, id: string) {
  return deleteDoc(userDoc(uid, 'activities', id));
}

// --- Spor & Hobi: Kayıtlar ---

export interface SaveActivityLogInput {
  activityId: string;
  entryMode: EntryMode;
  startedAt: Date;
  endedAt: Date;
  durationSec: number;
  values: Record<string, MetricValue>;
  effort?: number;
  mood?: number;
  note?: string;
  pauses?: SessionPauseRecord[];
  planId?: string;
}

// Firestore undefined kabul etmez; boş metin/geçersiz sayı da saklanmaz.
function cleanValues(values: Record<string, MetricValue>): Record<string, MetricValue> {
  const out: Record<string, MetricValue> = {};
  for (const [key, v] of Object.entries(values ?? {})) {
    if (v === undefined || v === null) continue;
    if (typeof v === 'string' && v.trim() === '') continue;
    if (typeof v === 'number' && !Number.isFinite(v)) continue;
    out[key] = typeof v === 'string' ? v.trim() : v;
  }
  return out;
}

function activityLogPayload(input: SaveActivityLogInput): Record<string, unknown> {
  return {
    activityId: input.activityId,
    entryMode: input.entryMode,
    startedAt: Timestamp.fromDate(input.startedAt),
    endedAt: Timestamp.fromDate(input.endedAt),
    durationSec: Math.max(0, Math.round(input.durationSec)),
    values: cleanValues(input.values),
    effort: input.effort != null ? input.effort : null,
    mood: input.mood != null ? input.mood : null,
    note: input.note && input.note.trim() ? input.note.trim() : null,
    planId: input.planId || null,
  };
}

export async function addActivityLog(uid: string, input: SaveActivityLogInput) {
  const payload = activityLogPayload(input);
  if (input.pauses && input.pauses.length > 0) payload.pauses = input.pauses;
  return addDoc(userCol(uid, 'activityLogs'), {
    ...payload,
    createdAt: serverTimestamp(),
  });
}

export async function updateActivityLog(
  uid: string,
  id: string,
  input: SaveActivityLogInput,
) {
  return updateDoc(userDoc(uid, 'activityLogs', id), activityLogPayload(input));
}

export async function deleteActivityLog(uid: string, id: string) {
  return deleteDoc(userDoc(uid, 'activityLogs', id));
}

// --- Spor & Hobi: Hedefler ---

export interface SaveActivityGoalInput {
  activityId: string;
  period: GoalPeriod;
  metricId?: string;
  target: number;
  mode: GoalMode;
}

function goalPayload(input: SaveActivityGoalInput): Record<string, unknown> {
  return {
    activityId: input.activityId,
    period: input.period,
    metricId: input.metricId || null,
    target: input.target,
    mode: input.mode,
  };
}

export async function addActivityGoal(uid: string, input: SaveActivityGoalInput) {
  return addDoc(userCol(uid, 'activityGoals'), {
    ...goalPayload(input),
    createdAt: serverTimestamp(),
  });
}

export async function updateActivityGoal(
  uid: string,
  id: string,
  input: SaveActivityGoalInput,
) {
  return updateDoc(userDoc(uid, 'activityGoals', id), goalPayload(input));
}

export async function deleteActivityGoal(uid: string, id: string) {
  return deleteDoc(userDoc(uid, 'activityGoals', id));
}

// --- Calendar: Aktivite Planı (planlanmış spor/hobi) ---

export interface SaveCalendarActivityPlanInput {
  activityId: string;
  targets?: Record<string, number>;
  note?: string;
  completion?: number;
  startsAt: Date;
  endsAt: Date;
  allDay?: boolean;
  color?: string;
}

// Hedef haritasından sayı olmayan / boş değerleri düş (Firestore undefined almaz).
function cleanTargets(targets?: Record<string, number>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const [key, v] of Object.entries(targets ?? {})) {
    if (typeof v === 'number' && Number.isFinite(v)) out[key] = v;
  }
  return out;
}

export async function addCalendarActivityPlan(
  uid: string,
  input: SaveCalendarActivityPlanInput,
) {
  const payload: Record<string, unknown> = {
    kind: 'activityPlan',
    activityId: input.activityId,
    targets: cleanTargets(input.targets),
    completion: clampCompletion(input.completion),
    startsAt: Timestamp.fromDate(input.startsAt),
    endsAt: Timestamp.fromDate(input.endsAt),
    allDay: input.allDay ?? false,
    createdAt: serverTimestamp(),
  };
  if (input.note && input.note.trim()) payload.note = input.note.trim();
  if (input.color) payload.color = input.color;
  return addDoc(userCol(uid, 'calendarItems'), payload);
}

// Form tam bir öğe gönderir → alanları tümüyle değiştir. `logId` forma dahil
// değil, bu yüzden burada dokunulmaz (bağ korunur).
export async function updateCalendarActivityPlan(
  uid: string,
  id: string,
  input: SaveCalendarActivityPlanInput,
) {
  return updateDoc(userDoc(uid, 'calendarItems', id), {
    activityId: input.activityId,
    targets: cleanTargets(input.targets),
    completion: clampCompletion(input.completion),
    startsAt: Timestamp.fromDate(input.startsAt),
    endsAt: Timestamp.fromDate(input.endsAt),
    allDay: input.allDay ?? false,
    note: input.note && input.note.trim() ? input.note.trim() : null,
    color: input.color || null,
  });
}

export async function setActivityPlanCompletion(uid: string, id: string, completion: number) {
  return updateDoc(userDoc(uid, 'calendarItems', id), {
    completion: clampCompletion(completion),
  });
}

/**
 * Planı gerçekleşen kayda bağlar. Kayıt oluştuğu an plan tamamlanmış sayılır —
 * yüzdeyi kullanıcı ayrıca girmek zorunda kalmasın.
 */
export async function linkActivityPlanToLog(uid: string, planId: string, logId: string) {
  return updateDoc(userDoc(uid, 'calendarItems', planId), {
    logId,
    completion: 100,
  });
}

/** Kayıt silinince plan yeniden "yapılmadı" durumuna döner. */
export async function unlinkActivityPlan(uid: string, planId: string) {
  return updateDoc(userDoc(uid, 'calendarItems', planId), {
    logId: null,
    completion: 0,
  });
}

// --- Antrenman: Özel egzersizler ---
// Hazır katalog koda gömülü (lib/exerciseCatalog); burası yalnızca kullanıcının
// kendi eklediklerini tutar.

export interface SaveExerciseInput {
  name: string;
  group: MuscleGroup;
  weighted: boolean;
}

export async function addExercise(uid: string, input: SaveExerciseInput) {
  return addDoc(userCol(uid, 'exercises'), {
    name: input.name.trim(),
    group: input.group,
    weighted: input.weighted,
    createdAt: serverTimestamp(),
  });
}

export async function updateExercise(uid: string, id: string, input: SaveExerciseInput) {
  return updateDoc(userDoc(uid, 'exercises', id), {
    name: input.name.trim(),
    group: input.group,
    weighted: input.weighted,
  });
}

export async function deleteExercise(uid: string, id: string) {
  return deleteDoc(userDoc(uid, 'exercises', id));
}

// --- Spor: Antrenman şablonları ---

export interface SaveWorkoutTemplateInput {
  name: string;
  items: TemplateItem[];
}

// Firestore undefined kabul etmez → isteğe bağlı hedefler yalnızca doluysa yazılır.
function cleanTemplateItems(items: TemplateItem[]): TemplateItem[] {
  return items.map((i) => {
    const out: TemplateItem = { exerciseId: i.exerciseId, name: i.name.trim(), type: i.type };
    if (i.type === 'cardio') {
      if (i.targetMinutes && i.targetMinutes > 0) out.targetMinutes = Math.round(i.targetMinutes);
    } else {
      out.sets = Math.max(1, Math.round(i.sets ?? 3));
      if (i.weighted === false) out.weighted = false;
      if (i.targetReps && i.targetReps > 0) out.targetReps = Math.round(i.targetReps);
      if (i.targetWeight && i.targetWeight > 0) out.targetWeight = i.targetWeight;
    }
    return out;
  });
}

export async function addWorkoutTemplate(uid: string, input: SaveWorkoutTemplateInput) {
  return addDoc(userCol(uid, 'workoutTemplates'), {
    name: input.name.trim(),
    items: cleanTemplateItems(input.items),
    createdAt: serverTimestamp(),
  });
}

export async function updateWorkoutTemplate(
  uid: string,
  id: string,
  input: SaveWorkoutTemplateInput,
) {
  return updateDoc(userDoc(uid, 'workoutTemplates', id), {
    name: input.name.trim(),
    items: cleanTemplateItems(input.items),
  });
}

// Antrenmanlar şablon adını kendi içinde taşıdığı için silme geçmişi bozmaz.
export async function deleteWorkoutTemplate(uid: string, id: string) {
  return deleteDoc(userDoc(uid, 'workoutTemplates', id));
}

// --- Spor: Antrenmanlar ---

export interface SaveWorkoutInput {
  templateId?: string;
  name: string;
  entryMode: EntryMode;
  startedAt: Date;
  durationSec: number;
  entries: SessionEntry[];
  note?: string;
  planId?: string;
}

function workoutPayload(input: SaveWorkoutInput): Record<string, unknown> {
  const durationSec = Math.max(0, Math.round(input.durationSec));
  return {
    templateId: input.templateId || null,
    name: input.name.trim() || 'Antrenman',
    entryMode: input.entryMode,
    startedAt: Timestamp.fromDate(input.startedAt),
    endedAt: Timestamp.fromDate(new Date(input.startedAt.getTime() + durationSec * 1000)),
    durationSec,
    // Boş set ve boş hareketler burada düşer (bkz. lib/workout → cleanEntries).
    entries: cleanEntries(input.entries),
    note: input.note && input.note.trim() ? input.note.trim() : null,
    planId: input.planId || null,
  };
}

export async function addWorkout(uid: string, input: SaveWorkoutInput) {
  return addDoc(userCol(uid, 'workouts'), {
    ...workoutPayload(input),
    createdAt: serverTimestamp(),
  });
}

export async function updateWorkout(uid: string, id: string, input: SaveWorkoutInput) {
  return updateDoc(userDoc(uid, 'workouts', id), workoutPayload(input));
}

export async function deleteWorkout(uid: string, id: string) {
  return deleteDoc(userDoc(uid, 'workouts', id));
}

// --- Calendar: Antrenman planı ---

export interface SaveCalendarWorkoutPlanInput {
  templateId: string;
  name: string;
  note?: string;
  completion?: number;
  startsAt: Date;
  endsAt: Date;
  allDay?: boolean;
  color?: string;
}

export async function addCalendarWorkoutPlan(uid: string, input: SaveCalendarWorkoutPlanInput) {
  const payload: Record<string, unknown> = {
    kind: 'workoutPlan',
    templateId: input.templateId,
    name: input.name.trim(),
    completion: clampCompletion(input.completion),
    startsAt: Timestamp.fromDate(input.startsAt),
    endsAt: Timestamp.fromDate(input.endsAt),
    allDay: input.allDay ?? false,
    createdAt: serverTimestamp(),
  };
  if (input.note && input.note.trim()) payload.note = input.note.trim();
  if (input.color) payload.color = input.color;
  return addDoc(userCol(uid, 'calendarItems'), payload);
}

// Form tam öğe gönderir; `workoutId` forma dahil değil → bağ korunur.
export async function updateCalendarWorkoutPlan(
  uid: string,
  id: string,
  input: SaveCalendarWorkoutPlanInput,
) {
  return updateDoc(userDoc(uid, 'calendarItems', id), {
    templateId: input.templateId,
    name: input.name.trim(),
    completion: clampCompletion(input.completion),
    startsAt: Timestamp.fromDate(input.startsAt),
    endsAt: Timestamp.fromDate(input.endsAt),
    allDay: input.allDay ?? false,
    note: input.note && input.note.trim() ? input.note.trim() : null,
    color: input.color || null,
  });
}

export async function setWorkoutPlanCompletion(uid: string, id: string, completion: number) {
  return updateDoc(userDoc(uid, 'calendarItems', id), {
    completion: clampCompletion(completion),
  });
}

/** Plan gerçekleşti: antrenmana bağla ve tamamlanmış say. */
export async function linkWorkoutPlan(uid: string, planId: string, workoutId: string) {
  return updateDoc(userDoc(uid, 'calendarItems', planId), { workoutId, completion: 100 });
}

/** Antrenman silinince plan yeniden "yapılmadı" olur. */
export async function unlinkWorkoutPlan(uid: string, planId: string) {
  return updateDoc(userDoc(uid, 'calendarItems', planId), { workoutId: null, completion: 0 });
}

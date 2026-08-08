import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { SessionType, EntryMode, CalendarFeature, SessionPauseRecord } from '../types';
import { typeHasQuestions, isQuestionTopic, clampCompletion } from '../types';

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
  tutorId?: string;
  atSchool?: boolean;
}

export async function saveSession(uid: string, input: SaveSessionInput) {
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
  if (input.type === 'private' && input.tutorId) payload.tutorId = input.tutorId;
  if (input.atSchool) payload.atSchool = true;
  return addDoc(userCol(uid, 'sessions'), payload);
}

export async function deleteSession(uid: string, id: string) {
  return deleteDoc(userDoc(uid, 'sessions', id));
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

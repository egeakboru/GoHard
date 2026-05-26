import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../firebase';
import type { SessionType, EntryMode } from '../types';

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

export interface SaveSessionInput {
  type: SessionType;
  entryMode: EntryMode;
  subjectId: string;
  sourceId?: string;
  startedAt: Date;
  endedAt: Date;
  durationSec: number;
  questionCount?: number;
  correctCount?: number;
  note?: string;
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
  if (input.type === 'question') {
    payload.questionCount = input.questionCount ?? 0;
    payload.correctCount = input.correctCount ?? 0;
  }
  if (input.note && input.note.trim()) payload.note = input.note.trim();
  return addDoc(userCol(uid, 'sessions'), payload);
}

export async function deleteSession(uid: string, id: string) {
  return deleteDoc(userDoc(uid, 'sessions', id));
}

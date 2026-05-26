import type { Timestamp } from 'firebase/firestore';

export type SessionType = 'question' | 'topic';
export type EntryMode = 'timer' | 'manual';

export interface Subject {
  id: string;
  name: string;
  color?: string; // hex, ör. "#3b7dff"
  createdAt?: Timestamp;
}

export interface Source {
  id: string;
  name: string;
  subjectId?: string;
  createdAt?: Timestamp;
}

export interface Session {
  id: string;
  type: SessionType;
  entryMode: EntryMode;
  subjectId: string;
  sourceId?: string;
  startedAt: Timestamp;
  endedAt: Timestamp;
  durationSec: number;
  questionCount?: number;
  correctCount?: number;
  note?: string;
  createdAt?: Timestamp;
}

export interface ActiveSession {
  type: SessionType;
  startedAt: number; // epoch ms
}

import type { Timestamp } from 'firebase/firestore';

export type SessionType =
  | 'question'
  | 'topic'
  | 'questionTopic'
  | 'mock'
  | 'review'
  | 'private';
export type EntryMode = 'timer' | 'manual';

// Bir oturum türünün soru/doğru sayısı taşıyıp taşımadığı.
// question + mock (deneme) + questionTopic (soru+konu) → evet. topic + review + private → hayır.
export function typeHasQuestions(t: SessionType): boolean {
  return t === 'question' || t === 'mock' || t === 'questionTopic';
}

// "Soru + Konu" birleşik türü: hem soru hem konu için ayrı kaynak taşır.
export function isQuestionTopic(t: SessionType): boolean {
  return t === 'questionTopic';
}

// Özel ders: grafiklerde taralı gösterilir, rekorlara hiç sayılmaz ve
// istatistiklerden isteğe bağlı olarak (filtre) tamamen çıkarılabilir.
export function isPrivateLesson(t: SessionType): boolean {
  return t === 'private';
}

// Görünen Türkçe etiketler.
export const SESSION_TYPE_LABEL: Record<SessionType, string> = {
  question: 'Soru Çözümü',
  topic: 'Konu Çalışma',
  questionTopic: 'Soru + Konu',
  mock: 'Deneme',
  review: 'Yanlış Kontrol',
  private: 'Özel Ders',
};

export const SESSION_TYPE_SHORT: Record<SessionType, string> = {
  question: 'Soru',
  topic: 'Konu',
  questionTopic: 'Soru+Konu',
  mock: 'Deneme',
  review: 'Yanlış',
  private: 'Özel',
};

// Bir oturum sırasında verilen duraklatma aralığı (mola).
// `resumedAt` null ise hâlâ duraklatılmış demektir.
export interface PauseInterval {
  pausedAt: number;          // epoch ms (ActiveSession içinde)
  resumedAt: number | null;
}

export interface SessionPauseRecord {
  pausedAt: Timestamp;
  resumedAt: Timestamp;
}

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

// Özel ders veren (hoca).
export interface Tutor {
  id: string;
  name: string;
  color?: string;
  createdAt?: Timestamp;
}

export interface Session {
  id: string;
  type: SessionType;
  entryMode: EntryMode;
  subjectId: string;
  sourceId?: string;
  topicSourceId?: string; // sadece type === 'questionTopic' için: konu kaynağı
  startedAt: Timestamp;
  endedAt: Timestamp;
  durationSec: number;
  questionCount?: number;
  correctCount?: number;
  note?: string;
  pauses?: SessionPauseRecord[];
  tutorId?: string; // sadece type === 'private' için anlamlı
  atSchool?: boolean; // okulda çözüldü: süre çalışma toplamına sayılmaz, sadece sorular sayılır
  createdAt?: Timestamp;
}

export interface ActiveSession {
  type: SessionType;
  startedAt: number; // epoch ms
  pauses?: PauseInterval[];
}

// --- Takvim (Calendar) ---

export type CalendarItemKind = 'event' | 'task' | 'studyPlan';

// Ders Programı tamamlanma yüzdesi: 0..100, 10'luk adımlar.
export const COMPLETION_STEPS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100] as const;

// Verilen değeri en yakın 10'luk adıma yuvarlar ve 0..100 aralığına sıkıştırır.
export function clampCompletion(value: number | undefined | null): number {
  const n = Math.round((value ?? 0) / 10) * 10;
  return Math.max(0, Math.min(100, n));
}

// Bir özelliğin altındaki seçenek. Sınırsız derinlikte alt seçenek alabilir.
export interface CalendarOption {
  id: string;
  label: string;
  options?: CalendarOption[];
}

// Etkinliğe iliştirilen üst seviye özellik (örn. "Ders türü", "Çalışma stili").
export interface CalendarFeature {
  id: string;
  name: string;
  options: CalendarOption[];
}

// Tekrar kullanılabilir etkinlik şablonu. İsmi + renk + özellik/seçenek ağacını
// içerir. Kullanıcı takvime etkinlik eklediğinde bir şablon seçer; istediği
// seçenekleri (opsiyonel) işaretler.
export interface EventTemplate {
  id: string;
  name: string;
  color?: string;
  features: CalendarFeature[];
  createdAt?: Timestamp;
}

// Takvime yerleştirilmiş etkinlik. İsteğe bağlı olarak bir şablona bağlıdır;
// şablon seçilmişse o ağaçtan işaretlenen seçenek ID'leri saklanır. Şablonsuz
// ("tek seferlik") etkinliklerde `templateId` boş kalır ve `title` kullanılır.
export interface CalendarEvent {
  id: string;
  kind: 'event';
  templateId?: string;     // opsiyonel — yoksa tek seferlik etkinlik
  title?: string;          // şablonsuz etkinlik başlığı
  selectedOptionIds: string[];
  note?: string;
  startsAt: Timestamp;
  endsAt: Timestamp;
  allDay?: boolean;
  color?: string; // şablon rengini geçersiz kılar
  createdAt?: Timestamp;
}

export interface CalendarTask {
  id: string;
  kind: 'task';
  title: string;
  note?: string;
  dueAt: Timestamp;
  completed: boolean;
  completedAt?: Timestamp;
  color?: string;
  createdAt?: Timestamp;
}

// Takvime önceden planlanmış çalışma oturumu ("Ders Programı").
// Normal oturumun planlanmış hâli: çalışma türü + ders + kaynak zorunlu,
// soru sayısı ve not opsiyonel. Tamamlanma yüzdesi (0..100, 10'luk adım)
// sonradan girilebilir; varsayılan 0.
export interface CalendarStudyPlan {
  id: string;
  kind: 'studyPlan';
  type: SessionType;        // çalışma türü (zorunlu)
  subjectId: string;        // ders (zorunlu)
  sourceId: string;         // kaynak (zorunlu) — birleşik türde "soru" kaynağı
  topicSourceId?: string;   // sadece 'questionTopic' türünde: konu kaynağı
  questionCount?: number;   // opsiyonel; sadece soru içeren türlerde anlamlı
  correctCount?: number;    // opsiyonel; sadece soru içeren türlerde anlamlı
  note?: string;            // opsiyonel
  completion: number;       // 0..100, 10'luk adımlarla; varsayılan 0
  startsAt: Timestamp;
  endsAt: Timestamp;
  allDay?: boolean;
  color?: string;           // ders rengini geçersiz kılar
  createdAt?: Timestamp;
}

export type CalendarItem = CalendarEvent | CalendarTask | CalendarStudyPlan;

// Haftalık hedefler: tek doküman, users/{uid}/settings/weeklyGoals.
export interface WeeklyGoals {
  questionCount: number;
  studyHours: number;
  updatedAt?: Timestamp;
}


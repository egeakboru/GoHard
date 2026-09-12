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

// Ders dinleme (eski adı "Özel Ders"; kayıtlarla uyum için iç anahtar hâlâ
// 'private'): grafiklerde taralı gösterilir, rekorlara yarım sayılır ve
// istatistiklerden yer yer (okul/dershane/özel ders) çıkarılabilir.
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
  private: 'Ders Dinleme',
};

export const SESSION_TYPE_SHORT: Record<SessionType, string> = {
  question: 'Soru',
  topic: 'Konu',
  questionTopic: 'Soru+Konu',
  mock: 'Deneme',
  review: 'Yanlış',
  private: 'Dinleme',
};

// Ders dinlemenin nerede olduğu (opsiyonel). Hoca yalnızca özel derste seçilir.
export type LecturePlace = 'course' | 'school' | 'private';

export const LECTURE_PLACES: LecturePlace[] = ['course', 'school', 'private'];

export const LECTURE_PLACE_LABEL: Record<LecturePlace, string> = {
  course: 'Dershane',
  school: 'Okul',
  private: 'Özel ders',
};

/**
 * Oturumun ders dinleme yeri. Yer alanı gelmeden önce "Özel Ders" olarak
 * kaydedilmiş oturumlarda hoca seçiliyse özel ders sayılır.
 */
export function lecturePlaceOf(s: {
  type: SessionType;
  lecturePlace?: LecturePlace;
  tutorId?: string;
}): LecturePlace | null {
  if (s.type !== 'private') return null;
  return s.lecturePlace ?? (s.tutorId ? 'private' : null);
}

/** Okul ve dershanede gün derslere bölünür (ders sayısı × ders süresi). */
export function placeHasLessons(
  place: LecturePlace | null | undefined,
): place is 'school' | 'course' {
  return place === 'school' || place === 'course';
}

/** İstatistikteki göster/gizle süzgecinin grupları; yeri seçilmemiş ders dinleme "diğer". */
export type LectureBucket = LecturePlace | 'other';

export const LECTURE_BUCKETS: LectureBucket[] = ['school', 'course', 'private', 'other'];

export const LECTURE_BUCKET_LABEL: Record<LectureBucket, string> = {
  ...LECTURE_PLACE_LABEL,
  other: 'Yeri belirtilmemiş',
};

export function lectureBucketOf(s: {
  type: SessionType;
  lecturePlace?: LecturePlace;
  tutorId?: string;
}): LectureBucket | null {
  if (s.type !== 'private') return null;
  return lecturePlaceOf(s) ?? 'other';
}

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
  lecturePlace?: LecturePlace; // sadece type === 'private' (ders dinleme) için
  tutorId?: string; // sadece ders dinlemede, yer "özel ders" iken
  // Okul/dershane: bu derse düşen ders sayısı. Bir günde birden çok ders
  // dinlendiyse her ders ayrı kayıttır; hepsi aynı grup kimliğini taşır.
  lessonCount?: number;
  lectureGroupId?: string;
  atSchool?: boolean; // okulda çözüldü: süre çalışma toplamına sayılmaz, sadece sorular sayılır
  // Yalnızca denemeden türetilen kayıtlarda (Firestore'a yazılmaz): doğru/yanlışı
  // girilmiş soru sayısı. Sonucu girilmemiş deneme doğru oranına katılmaz.
  gradedCount?: number;
  createdAt?: Timestamp;
}

export interface ActiveSession {
  type: SessionType;
  startedAt: number; // epoch ms
  pauses?: PauseInterval[];
  endsAt?: number; // epoch ms; gelince sayaç kendiliğinden durur (ders dinleme)
}

// --- Takvim (Calendar) ---

export type CalendarItemKind = 'event' | 'task' | 'studyPlan' | 'activityPlan' | 'workoutPlan';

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

// Takvime planlanmış spor/hobi aktivitesi. Ders Programı'nın (CalendarStudyPlan)
// birebir kardeşi: aynı zaman alanları, aynı tamamlanma mantığı.
//
// Farkı `logId`: plan gerçekleştiğinde oluşan kayda bağlanır. "Planladım" ile
// "yaptım" arasındaki bağ, spor takibinde en değerli veri — hangi planların
// gerçeğe döndüğünü ancak bu bağ sayesinde ölçebiliyoruz.
export interface CalendarActivityPlan {
  id: string;
  kind: 'activityPlan';
  activityId: string;
  /** Planlanan metrik hedefleri: metric.id → sayı (ör. "5 km koş"). */
  targets?: Record<string, number>;
  note?: string;
  completion: number;       // 0..100, 10'luk adım; kayıt bağlanınca 100
  logId?: string;           // gerçekleşen ActivityLog
  startsAt: Timestamp;
  endsAt: Timestamp;
  allDay?: boolean;
  color?: string;           // aktivite rengini geçersiz kılar
  createdAt?: Timestamp;
}

// Takvime planlanmış antrenman şablonu ("Leg Day · Salı 18:00"). Plana
// tıklanınca antrenman başlatılır ya da geçmişten eklenir; oluşan antrenman
// `workoutId` ile plana bağlanır.
export interface CalendarWorkoutPlan {
  id: string;
  kind: 'workoutPlan';
  templateId: string;
  /** Şablon adının plan anındaki hâli — şablon silinse de takvim okunur. */
  name: string;
  note?: string;
  completion: number;       // 0..100; antrenman bağlanınca 100
  workoutId?: string;
  startsAt: Timestamp;
  endsAt: Timestamp;
  allDay?: boolean;
  color?: string;
  createdAt?: Timestamp;
}

export type CalendarItem =
  | CalendarEvent
  | CalendarTask
  | CalendarStudyPlan
  | CalendarActivityPlan
  | CalendarWorkoutPlan;

// İstatistik görünümü: okul/dershane ders süresi ve grafik renkleri.
// Tek doküman, users/{uid}/settings/statsDisplay.
export interface StatsSettings {
  schoolColor: string;
  courseColor: string;
  examColor: string;
  schoolLessonMin: number;
  courseLessonMin: number;
}

export const DEFAULT_STATS_SETTINGS: StatsSettings = {
  schoolColor: '#f59e0b',
  courseColor: '#8b5cf6',
  examColor: '#e11d48',
  schoolLessonMin: 40,
  courseLessonMin: 35,
};

// Haftalık hedefler: tek doküman, users/{uid}/settings/weeklyGoals.
export interface WeeklyGoals {
  questionCount: number;
  studyHours: number;
  updatedAt?: Timestamp;
}


// --- Deneme Takibi (mock exam) ---
// Çalışma oturumlarından tamamen ayrı bir kayıt türü: süre/kaynak değil,
// ders bazlı doğru-yanlış ve (kurumda çözüldüyse) sıralama tutulur.
// Not: `SessionType.mock` ("Deneme" oturumu) çalışma süresi takibi için
// olduğu gibi kalır; buradaki kayıtlar onunla karışmaz.

export type ExamKind = 'tyt' | 'ayt';

// Denemenin nerede çözüldüğü. Sıralama yalnızca kurum denemelerinde anlamlı.
export type ExamPlace = 'school' | 'course' | 'home';

export const EXAM_KINDS: ExamKind[] = ['tyt', 'ayt'];
export const EXAM_PLACES: ExamPlace[] = ['school', 'course', 'home'];

export const EXAM_KIND_LABEL: Record<ExamKind, string> = {
  tyt: 'TYT',
  ayt: 'AYT',
};

export const EXAM_PLACE_LABEL: Record<ExamPlace, string> = {
  school: 'Okul',
  course: 'Dershane',
  home: 'Ev',
};

/** Evde çözülen denemede sıralama yoktur. */
export function placeHasRank(place: ExamPlace): boolean {
  return place !== 'home';
}

// Tek bir ders (yaprak) sonucu. Boş sayısı saklanmaz: soru − doğru − yanlış.
export interface ExamResult {
  correct: number;
  wrong: number;
}

export interface Exam {
  id: string;
  kind: ExamKind;
  place: ExamPlace;
  name?: string;              // "3D TYT 5" gibi opsiyonel deneme adı
  takenAt: Timestamp;         // denemenin çözüldüğü gün
  results: Record<string, ExamResult>; // yaprak ders id → D/Y (bkz. lib/exams.ts)
  rank?: number;              // sadece okul/dershane
  note?: string;
  // İstatistik senkronu (bu özellikten sonra eklenen denemeler): YKS27
  // grafiklerine "Deneme" olarak yansır. Süre sayaçtan ya da formdan gelir;
  // saat bilinmiyorsa takenAt'e göre yerleşir.
  syncStats?: boolean;
  durationSec?: number;
  startedAt?: Timestamp | null;
  endedAt?: Timestamp | null;
  createdAt?: Timestamp;
}

// --- Spor & Hobi Takibi (activities) ---
// Çalışma oturumlarından ayrı bir dünya: burada "ne ölçüleceği" sabit değil,
// kullanıcı her aktivite için kendi metriklerini tanımlar (koşuda mesafe,
// ağırlıkta kilo, gitarda tempo). Sabit şema seçilseydi ya onlarca boş alan
// taşınırdı ya da her yeni hobi kod değişikliği isterdi.

export type ActivityCategory = 'sport' | 'hobby';

export const ACTIVITY_CATEGORIES: ActivityCategory[] = ['sport', 'hobby'];

export const ACTIVITY_CATEGORY_LABEL: Record<ActivityCategory, string> = {
  sport: 'Spor',
  hobby: 'Hobi',
};

// Bir metriğin veri tipi. 'duration' log'un kendi durationSec'i değildir;
// ek bir süre alanı gerekirse (ör. "ısınma") kullanılır.
export type MetricKind =
  | 'count'     // tekrar, sayfa, set sayısı
  | 'distance'  // km / m
  | 'weight'    // kg
  | 'duration'  // dakika (girişte dakika, saklamada dakika)
  | 'rating'    // 1..10 (zorluk, keyif)
  | 'text'      // parça adı, rota
  | 'bool'      // evet/hayır
  | 'option';   // önceden tanımlı seçenek listesi

export const METRIC_KINDS: MetricKind[] = [
  'count',
  'distance',
  'weight',
  'duration',
  'rating',
  'text',
  'bool',
  'option',
];

export const METRIC_KIND_LABEL: Record<MetricKind, string> = {
  count: 'Sayı',
  distance: 'Mesafe',
  weight: 'Ağırlık',
  duration: 'Süre',
  rating: 'Puan (1-10)',
  text: 'Metin',
  bool: 'Evet / Hayır',
  option: 'Seçenek',
};

/**
 * İstatistik ve rekor sayfalarının bel kemiği: bir metriğin dönem özetinde
 * nasıl birleştirileceği. Sayfalar aktiviteyi tanımak zorunda kalmaz, metrik
 * listesini gezip buradaki tercihi uygular → yeni hobi eklendiğinde istatistik
 * kodu değişmez.
 */
export type MetricAggregation = 'sum' | 'avg' | 'max' | 'min' | 'last' | 'none';

export const METRIC_AGGREGATION_LABEL: Record<MetricAggregation, string> = {
  sum: 'Toplam',
  avg: 'Ortalama',
  max: 'En yüksek',
  min: 'En düşük',
  last: 'Son değer',
  none: 'Özetlenmez',
};

/** Sayısal metrikler toplanabilir/ortalanabilir; metin, evet-hayır ve seçenek olmaz. */
export function metricIsNumeric(kind: MetricKind): boolean {
  return (
    kind === 'count' ||
    kind === 'distance' ||
    kind === 'weight' ||
    kind === 'duration' ||
    kind === 'rating'
  );
}

/**
 * Ölçünün varsayılan özeti — kullanıcıya sorulmaz, türden çıkarılır:
 * sayı, mesafe ve süre toplanır (bu hafta 24 km), puan ortalanır (ort. 7/10),
 * ağırlık en yüksek değeriyle özetlenir (rekor), evet/hayır kaç kez "evet"
 * dendiğini sayar. İstatistik sekmesinde ölçü başına değiştirilebilir.
 */
export function defaultAggregationFor(kind: MetricKind): MetricAggregation {
  switch (kind) {
    case 'count':
    case 'distance':
    case 'duration':
    case 'bool':
      return 'sum';
    case 'weight':
      return 'max';
    case 'rating':
      return 'avg';
    default:
      return 'none';
  }
}

export interface ActivityMetric {
  id: string;                    // slug; log.values anahtarı → nokta içermez
  label: string;                 // "Mesafe"
  kind: MetricKind;
  unit?: string;                 // "km", "kg", "sayfa"
  aggregation: MetricAggregation;
  options?: string[];            // sadece kind === 'option'
  showInSummary?: boolean;       // aktivite kartında öne çıkar
  required?: boolean;
}

export interface Activity {
  id: string;
  name: string;                  // "Koşu", "Gitar"
  category: ActivityCategory;
  color?: string;
  metrics: ActivityMetric[];
  tracksDuration: boolean;       // false → sadece "yaptım" (kitap, vitamin)
  archived?: boolean;
  createdAt?: Timestamp;
}

export type MetricValue = number | string | boolean;

// --- Antrenman (egzersiz & set) ---

export type MuscleGroup =
  | 'chest'
  | 'back'
  | 'legs'
  | 'shoulders'
  | 'arms'
  | 'core'
  | 'cardio'
  | 'other';

export const MUSCLE_GROUPS: MuscleGroup[] = [
  'chest',
  'back',
  'legs',
  'shoulders',
  'arms',
  'core',
  'cardio',
  'other',
];

export const MUSCLE_GROUP_LABEL: Record<MuscleGroup, string> = {
  chest: 'Göğüs',
  back: 'Sırt',
  legs: 'Bacak',
  shoulders: 'Omuz',
  arms: 'Kol',
  core: 'Karın',
  cardio: 'Kardiyo',
  other: 'Diğer',
};

/**
 * Kullanıcının eklediği egzersiz. Hazır katalog koda gömülüdür (lib/exerciseCatalog),
 * bu koleksiyon yalnızca kataloğa eklenenleri tutar. İkisi tek listede birleşir.
 */
export interface Exercise {
  id: string;
  name: string;
  group: MuscleGroup;
  /** false → vücut ağırlığı hareketi; kilo alanı isteğe bağlı kalır. */
  weighted: boolean;
  createdAt?: Timestamp;
}

// --- Spor: antrenman şablonları ve antrenmanlar ---
// Spor, hobilerin "aktivite + metrik" modelini kullanmaz. Akış: kullanıcı bir
// şablon kurar ("Leg Day": 3 set Squat, 3 set RDL), sonra ya canlı başlatır ya
// da geçmiş antrenman olarak ekler. İkisi de aynı Workout kaydını üretir.

export type ExerciseType = 'strength' | 'cardio';

/** Kardiyo grubundaki hareketler süreyle, diğerleri setle tutulur. */
export function exerciseTypeOf(group: MuscleGroup): ExerciseType {
  return group === 'cardio' ? 'cardio' : 'strength';
}

/** Şablondaki tek hareket. Hedefler isteğe bağlıdır. */
export interface TemplateItem {
  exerciseId: string;
  /** Egzersiz adının şablona eklendiği andaki hâli (egzersiz silinse de okunur). */
  name: string;
  type: ExerciseType;
  /** false → vücut ağırlığı; kilo alanı gösterilmez. */
  weighted?: boolean;
  sets?: number;          // kuvvet
  targetReps?: number;    // kuvvet
  targetWeight?: number;  // kuvvet
  targetMinutes?: number; // kardiyo
}

export interface WorkoutTemplate {
  id: string;
  name: string;
  items: TemplateItem[];
  createdAt?: Timestamp;
}

/** Tek set. İkisi de boş olabilir — boş setler kaydedilirken düşer. */
export interface SessionSet {
  reps?: number;
  weight?: number;
}

/** Antrenmandaki tek hareket: şablondan gelir ya da "ekstra" eklenir. */
export interface SessionEntry {
  /** Yalnızca oturum sırasında: kardiyo kronometresi gibi kararlı referanslar için. */
  key?: string;
  exerciseId: string;
  name: string;
  type: ExerciseType;
  weighted?: boolean;
  /** Şablona dokunmadan bu antrenmana özel eklenen hareket. */
  extra?: boolean;
  sets: SessionSet[];
  durationSec?: number;   // kardiyo
  targetReps?: number;
  targetWeight?: number;
  targetMinutes?: number;
}

export interface Workout {
  id: string;
  /** Yoksa şablonsuz (boş) antrenman. */
  templateId?: string;
  /** Şablon adının kayıttaki hâli ("Leg Day"). */
  name: string;
  entryMode: EntryMode;   // 'timer' → canlı, 'manual' → geçmişten eklendi
  startedAt: Timestamp;
  endedAt: Timestamp;
  durationSec: number;
  entries: SessionEntry[];
  note?: string;
  /** Takvimdeki antrenman planından geldiyse. */
  planId?: string;
  createdAt?: Timestamp;
}

/**
 * Canlı antrenmanın taslağı. localStorage'da tutulur → salonda sayfa yenilense
 * ya da telefon kilitlense de girilen setler kaybolmaz.
 */
export interface ActiveWorkout {
  templateId?: string;
  planId?: string;
  name: string;
  startedAt: number;      // epoch ms
  entries: SessionEntry[];
  /** Çalışan kardiyo kronometresi (aynı anda yalnızca biri). */
  cardio?: { key: string; startedAt: number } | null;
}

export interface ActivityLog {
  id: string;
  activityId: string;
  entryMode: EntryMode;                  // 'timer' | 'manual' (oturumlarla ortak)
  startedAt: Timestamp;
  endedAt: Timestamp;
  durationSec: number;                   // tracksDuration false ise 0
  values: Record<string, MetricValue>;   // metric.id → değer
  effort?: number;                       // 1..10, tüm aktivitelerde ortak
  mood?: number;                         // 1..5, tüm aktivitelerde ortak
  note?: string;
  pauses?: SessionPauseRecord[];
  planId?: string;                       // hangi takvim planından geldi
  createdAt?: Timestamp;
}

export interface ActiveActivity {
  activityId: string;
  startedAt: number;                     // epoch ms
  pauses?: PauseInterval[];
}

// Hedefler. `mode: 'atMost'` kısıtlayıcı hobiler içindir ("haftada en fazla
// 2 gün oyun") — hobide bu, teşvik edici hedef kadar sık isteniyor.
export type GoalPeriod = 'week' | 'month';
export type GoalMode = 'atLeast' | 'atMost';

export const GOAL_PERIOD_LABEL: Record<GoalPeriod, string> = {
  week: 'Haftalık',
  month: 'Aylık',
};

export const GOAL_MODE_LABEL: Record<GoalMode, string> = {
  atLeast: 'En az',
  atMost: 'En fazla',
};

export interface ActivityGoal {
  id: string;
  activityId: string;
  period: GoalPeriod;
  /**
   * Hangi ölçü sayılacak:
   *  - undefined  → o dönemde aktivite yapılan **gün** sayısı (frekans hedefi)
   *  - 'duration' → toplam süre (dakika)
   *  - diğer      → o metriğin dönem toplamı
   */
  metricId?: string;
  target: number;
  mode: GoalMode;
  createdAt?: Timestamp;
}

/** Frekans hedefi (gün sayısı) için ayrılmış metricId değeri. */
export const GOAL_DURATION_METRIC = 'duration';

/** 1..10 puan aralığına sıkıştırır. */
export function clampRating(v: number, max = 10): number {
  return Math.max(1, Math.min(max, Math.round(v)));
}

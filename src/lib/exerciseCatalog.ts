import type { MuscleGroup } from '../types';

// Hazır egzersiz kataloğu. Koda gömülü çünkü herkeste aynı ve değişmiyor —
// her kullanıcının Firestore'una 60 doküman yazmanın anlamı yok. Kullanıcının
// eklediği egzersizler ayrı koleksiyonda tutulur, iki liste arayüzde birleşir
// (bkz. lib/workout.ts → mergeExercises).
//
// Kimlikler kalıcıdır: şablonlar ve antrenmanlar bu id'lere bağlanır, değiştirilemez.
// Grup sırası içinde hareketler kabaca popülerliğe göre dizili; şablon
// önerileri bu sırayı kullanır (bkz. lib/workoutTemplates → suggestExercises).
// Kardiyo grubundakiler süreyle, diğerleri set/tekrar/kiloyla tutulur.

export interface CatalogExercise {
  id: string;
  name: string;
  group: MuscleGroup;
  /** false → vücut ağırlığı hareketi (kilo alanı isteğe bağlı). */
  weighted: boolean;
}

export const EXERCISE_CATALOG: CatalogExercise[] = [
  // Göğüs
  { id: 'bench-press', name: 'Bench Press', group: 'chest', weighted: true },
  { id: 'incline-bench-press', name: 'Incline Bench Press', group: 'chest', weighted: true },
  { id: 'dumbbell-press', name: 'Dumbbell Press', group: 'chest', weighted: true },
  {
    id: 'incline-dumbbell-press',
    name: 'Incline Dumbbell Press',
    group: 'chest',
    weighted: true,
  },
  { id: 'dumbbell-fly', name: 'Dumbbell Fly', group: 'chest', weighted: true },
  { id: 'cable-crossover', name: 'Cable Crossover', group: 'chest', weighted: true },
  { id: 'chest-press-machine', name: 'Chest Press (Makine)', group: 'chest', weighted: true },
  { id: 'dips', name: 'Dips (Paralel)', group: 'chest', weighted: false },
  { id: 'push-up', name: 'Şınav', group: 'chest', weighted: false },

  // Sırt
  { id: 'deadlift', name: 'Deadlift', group: 'back', weighted: true },
  { id: 'barbell-row', name: 'Barbell Row', group: 'back', weighted: true },
  { id: 'dumbbell-row', name: 'Dumbbell Row', group: 'back', weighted: true },
  { id: 't-bar-row', name: 'T-Bar Row', group: 'back', weighted: true },
  { id: 'lat-pulldown', name: 'Lat Pulldown', group: 'back', weighted: true },
  { id: 'seated-row', name: 'Seated Row', group: 'back', weighted: true },
  { id: 'pull-up', name: 'Barfiks', group: 'back', weighted: false },
  { id: 'face-pull', name: 'Face Pull', group: 'back', weighted: true },
  { id: 'hyperextension', name: 'Hyperextension', group: 'back', weighted: false },

  // Bacak
  { id: 'squat', name: 'Squat', group: 'legs', weighted: true },
  { id: 'front-squat', name: 'Front Squat', group: 'legs', weighted: true },
  { id: 'leg-press', name: 'Leg Press', group: 'legs', weighted: true },
  { id: 'romanian-deadlift', name: 'Romanian Deadlift', group: 'legs', weighted: true },
  { id: 'leg-extension', name: 'Leg Extension', group: 'legs', weighted: true },
  { id: 'leg-curl', name: 'Leg Curl', group: 'legs', weighted: true },
  { id: 'lunge', name: 'Lunge', group: 'legs', weighted: true },
  {
    id: 'bulgarian-split-squat',
    name: 'Bulgarian Split Squat',
    group: 'legs',
    weighted: true,
  },
  { id: 'hip-thrust', name: 'Hip Thrust', group: 'legs', weighted: true },
  { id: 'calf-raise', name: 'Calf Raise', group: 'legs', weighted: true },

  // Omuz
  { id: 'overhead-press', name: 'Overhead Press', group: 'shoulders', weighted: true },
  {
    id: 'dumbbell-shoulder-press',
    name: 'Dumbbell Shoulder Press',
    group: 'shoulders',
    weighted: true,
  },
  { id: 'arnold-press', name: 'Arnold Press', group: 'shoulders', weighted: true },
  { id: 'lateral-raise', name: 'Lateral Raise', group: 'shoulders', weighted: true },
  { id: 'front-raise', name: 'Front Raise', group: 'shoulders', weighted: true },
  { id: 'rear-delt-fly', name: 'Rear Delt Fly', group: 'shoulders', weighted: true },
  { id: 'upright-row', name: 'Upright Row', group: 'shoulders', weighted: true },
  { id: 'shrug', name: 'Shrug', group: 'shoulders', weighted: true },

  // Kol
  { id: 'barbell-curl', name: 'Barbell Curl', group: 'arms', weighted: true },
  { id: 'dumbbell-curl', name: 'Dumbbell Curl', group: 'arms', weighted: true },
  { id: 'hammer-curl', name: 'Hammer Curl', group: 'arms', weighted: true },
  { id: 'preacher-curl', name: 'Preacher Curl', group: 'arms', weighted: true },
  { id: 'concentration-curl', name: 'Concentration Curl', group: 'arms', weighted: true },
  { id: 'triceps-pushdown', name: 'Triceps Pushdown', group: 'arms', weighted: true },
  { id: 'skull-crusher', name: 'Skull Crusher', group: 'arms', weighted: true },
  {
    id: 'overhead-triceps-extension',
    name: 'Overhead Triceps Extension',
    group: 'arms',
    weighted: true,
  },
  { id: 'triceps-dips', name: 'Triceps Dips', group: 'arms', weighted: false },
  { id: 'wrist-curl', name: 'Wrist Curl', group: 'arms', weighted: true },

  // Karın
  { id: 'plank', name: 'Plank', group: 'core', weighted: false },
  { id: 'crunch', name: 'Mekik', group: 'core', weighted: false },
  { id: 'leg-raise', name: 'Leg Raise', group: 'core', weighted: false },
  { id: 'hanging-knee-raise', name: 'Hanging Knee Raise', group: 'core', weighted: false },
  { id: 'russian-twist', name: 'Russian Twist', group: 'core', weighted: false },
  { id: 'cable-crunch', name: 'Cable Crunch', group: 'core', weighted: true },
  { id: 'ab-wheel', name: 'Ab Wheel', group: 'core', weighted: false },
  { id: 'mountain-climber', name: 'Mountain Climber', group: 'core', weighted: false },
  { id: 'burpee', name: 'Burpee', group: 'other', weighted: false },

  // Kardiyo
  { id: 'treadmill', name: 'Koşu Bandı', group: 'cardio', weighted: false },
  { id: 'stationary-bike', name: 'Bisiklet', group: 'cardio', weighted: false },
  { id: 'rowing-machine', name: 'Kürek', group: 'cardio', weighted: false },
  { id: 'elliptical', name: 'Eliptik', group: 'cardio', weighted: false },
  { id: 'jump-rope', name: 'İp Atlama', group: 'cardio', weighted: false },
  { id: 'outdoor-run', name: 'Koşu', group: 'cardio', weighted: false },
  { id: 'walking', name: 'Yürüyüş', group: 'cardio', weighted: false },
  { id: 'stair-climber', name: 'Merdiven', group: 'cardio', weighted: false },
  { id: 'swimming', name: 'Yüzme', group: 'cardio', weighted: false },
];

export const CATALOG_BY_ID: Record<string, CatalogExercise> = Object.fromEntries(
  EXERCISE_CATALOG.map((e) => [e.id, e]),
);

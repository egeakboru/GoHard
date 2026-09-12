import type { Exercise, MuscleGroup, TemplateItem } from '../types';
import { exerciseTypeOf } from '../types';
import { CATALOG_BY_ID, EXERCISE_CATALOG } from './exerciseCatalog';
import { normalizeText } from './workout';

// Şablon oluştururken önerilenler: hazır başlangıç şablonları ve şablonun
// adına/içeriğine göre hareket önerileri. Boş bir listeye bakmak yerine
// "Leg Day" yazınca bacak hareketleri öne gelsin.

interface StarterItem {
  id: string;
  sets?: number;
  reps?: number;
  minutes?: number;
}

export interface StarterTemplate {
  key: string;
  name: string;
  items: StarterItem[];
}

// Kilo hedefi bilerek yok: kişiye göre değişir, kullanıcı kendi yazar.
export const STARTER_TEMPLATES: StarterTemplate[] = [
  {
    key: 'leg',
    name: 'Leg Day',
    items: [
      { id: 'squat', sets: 4, reps: 8 },
      { id: 'romanian-deadlift', sets: 3, reps: 10 },
      { id: 'leg-press', sets: 3, reps: 12 },
      { id: 'leg-curl', sets: 3, reps: 12 },
      { id: 'calf-raise', sets: 3, reps: 15 },
    ],
  },
  {
    key: 'push',
    name: 'Push Day',
    items: [
      { id: 'bench-press', sets: 4, reps: 8 },
      { id: 'incline-dumbbell-press', sets: 3, reps: 10 },
      { id: 'overhead-press', sets: 3, reps: 8 },
      { id: 'lateral-raise', sets: 3, reps: 15 },
      { id: 'triceps-pushdown', sets: 3, reps: 12 },
    ],
  },
  {
    key: 'pull',
    name: 'Pull Day',
    items: [
      { id: 'deadlift', sets: 3, reps: 5 },
      { id: 'lat-pulldown', sets: 3, reps: 10 },
      { id: 'barbell-row', sets: 3, reps: 8 },
      { id: 'face-pull', sets: 3, reps: 15 },
      { id: 'barbell-curl', sets: 3, reps: 10 },
    ],
  },
  {
    key: 'full',
    name: 'Full Body',
    items: [
      { id: 'squat', sets: 3, reps: 8 },
      { id: 'bench-press', sets: 3, reps: 8 },
      { id: 'barbell-row', sets: 3, reps: 8 },
      { id: 'overhead-press', sets: 3, reps: 10 },
      { id: 'hanging-knee-raise', sets: 3, reps: 12 },
    ],
  },
  {
    key: 'cardio',
    name: 'Kardiyo',
    items: [
      { id: 'treadmill', minutes: 20 },
      { id: 'stationary-bike', minutes: 15 },
    ],
  },
];

export function starterItems(starter: StarterTemplate): TemplateItem[] {
  const out: TemplateItem[] = [];
  for (const s of starter.items) {
    const c = CATALOG_BY_ID[s.id];
    if (!c) continue;
    const type = exerciseTypeOf(c.group);
    if (type === 'cardio') {
      out.push({
        exerciseId: c.id,
        name: c.name,
        type,
        ...(s.minutes ? { targetMinutes: s.minutes } : {}),
      });
    } else {
      out.push({
        exerciseId: c.id,
        name: c.name,
        type,
        weighted: c.weighted,
        sets: s.sets ?? 3,
        ...(s.reps ? { targetReps: s.reps } : {}),
      });
    }
  }
  return out;
}

// Şablon adındaki anahtar kelime → öne çıkacak kas grupları.
const FOCUS: { words: string[]; groups: MuscleGroup[] }[] = [
  { words: ['leg', 'bacak', 'squat', 'lower', 'alt vucut'], groups: ['legs'] },
  { words: ['push', 'itis', 'gogus', 'chest'], groups: ['chest', 'shoulders', 'arms'] },
  { words: ['pull', 'cekis', 'sirt', 'back'], groups: ['back', 'arms'] },
  { words: ['upper', 'ust vucut'], groups: ['chest', 'back', 'shoulders', 'arms'] },
  { words: ['omuz', 'shoulder'], groups: ['shoulders'] },
  { words: ['kol', 'arm', 'biceps', 'triceps'], groups: ['arms'] },
  { words: ['karin', 'core', 'abs'], groups: ['core'] },
  { words: ['kardiyo', 'cardio', 'kosu', 'run'], groups: ['cardio'] },
  { words: ['full', 'tum vucut', 'tam vucut'], groups: ['legs', 'chest', 'back', 'shoulders'] },
];

// İpucu yokken: herkesin şablonunda olan temel hareketler.
const POPULAR = [
  'squat',
  'bench-press',
  'deadlift',
  'barbell-row',
  'overhead-press',
  'lat-pulldown',
  'leg-press',
  'pull-up',
  'treadmill',
];

/**
 * Şablon editöründeki öneri çipleri. Önce adın ipucuna bakılır ("Leg Day" →
 * bacak), yoksa şablona eklenmiş hareketlerin gruplarına. Gruplar arasında
 * sırayla seçilir ki "Push" önerileri 8 göğüs hareketinden oluşmasın.
 */
export function suggestExercises(
  name: string,
  items: TemplateItem[],
  library: Exercise[],
  limit = 8,
): Exercise[] {
  const taken = new Set(items.map((i) => i.exerciseId));
  const byId = new Map(library.map((e) => [e.id, e]));

  const groups: MuscleGroup[] = [];
  const text = normalizeText(name);
  for (const f of FOCUS) {
    if (!f.words.some((w) => text.includes(w))) continue;
    for (const g of f.groups) if (!groups.includes(g)) groups.push(g);
  }
  if (groups.length === 0) {
    for (const i of items) {
      const g = byId.get(i.exerciseId)?.group;
      if (g && !groups.includes(g)) groups.push(g);
    }
  }

  let ids: string[];
  if (groups.length === 0) {
    ids = POPULAR;
  } else {
    // Her grubun katalog sırası (popülerlik) korunarak gruplar arasında dönülür.
    const queues = groups.map((g) =>
      EXERCISE_CATALOG.filter((c) => c.group === g && !taken.has(c.id)).map((c) => c.id),
    );
    ids = [];
    while (ids.length < limit && queues.some((q) => q.length > 0)) {
      for (const q of queues) {
        const next = q.shift();
        if (next) ids.push(next);
        if (ids.length >= limit) break;
      }
    }
  }

  const out: Exercise[] = [];
  for (const id of ids) {
    if (taken.has(id)) continue;
    const ex = byId.get(id);
    if (ex) out.push(ex);
    if (out.length >= limit) break;
  }
  return out;
}

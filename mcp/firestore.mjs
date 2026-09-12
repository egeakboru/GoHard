// Firestore erişim katmanı: admin SDK başlatma, uid çözümleme, veri çekme.
//
// GÜVENLİK: Admin SDK `firestore.rules`'u tamamen bypass eder. uid bu modülde
// bir kez çözülür ve dışarıya parametre olarak açılmaz — böylece model uydurduğu
// bir uid ile başka bir hesabın verisine erişemez.

import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cert, initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, Timestamp, getFirestore } from 'firebase-admin/firestore';

import { EXAM_SUBJECT_ID, EXAM_SUBJECT_NAME, examToSession } from './exams.mjs';
import { DEFAULT_STATS_SETTINGS } from './rules.mjs';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

let db = null;
let uidPromise = null;

function init() {
  if (db) return db;
  const keyPath = resolve(
    projectRoot,
    process.env.GOHARD_KEY ?? 'serviceAccountKey.json',
  );
  let serviceAccount;
  try {
    serviceAccount = JSON.parse(readFileSync(keyPath, 'utf8'));
  } catch (err) {
    throw new Error(
      `Service account anahtarı okunamadı: ${keyPath}\n` +
        `GOHARD_KEY ortam değişkeni ile başka bir yol verebilirsin.\n${err.message}`,
    );
  }
  if (!getApps().length) initializeApp({ credential: cert(serviceAccount) });
  db = getFirestore();
  return db;
}

/** uid'yi bir kez çözer: önce GOHARD_UID, yoksa GOHARD_EMAIL üzerinden. */
export function getUid() {
  if (uidPromise) return uidPromise;
  uidPromise = (async () => {
    init();
    if (process.env.GOHARD_UID) return process.env.GOHARD_UID;
    const email = process.env.GOHARD_EMAIL;
    if (!email) {
      throw new Error(
        'GOHARD_UID veya GOHARD_EMAIL ortam değişkenlerinden biri tanımlı olmalı.',
      );
    }
    const user = await getAuth().getUserByEmail(email);
    return user.uid;
  })();
  return uidPromise;
}

async function col(name) {
  const uid = await getUid();
  return init().collection('users').doc(uid).collection(name);
}

async function settingsDoc(name) {
  const uid = await getUid();
  return init().collection('users').doc(uid).collection('settings').doc(name).get();
}

const ts = (v) => (v && typeof v.toDate === 'function' ? v.toDate() : null);

// --- Taksonomi (ders / kaynak / hoca) ---

let taxonomyCache = null;
let taxonomyAt = 0;
const TAXONOMY_TTL_MS = 60_000;

export async function fetchTaxonomy() {
  if (taxonomyCache && Date.now() - taxonomyAt < TAXONOMY_TTL_MS) {
    return taxonomyCache;
  }
  const [subjectsCol, sourcesCol, tutorsCol] = await Promise.all([
    col('subjects'),
    col('sources'),
    col('tutors'),
  ]);
  const [subjects, sources, tutors] = await Promise.all([
    subjectsCol.get(),
    sourcesCol.get(),
    tutorsCol.get(),
  ]);
  const map = (snap) =>
    snap.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: undefined }));
  taxonomyCache = {
    subjects: map(subjects),
    sources: map(sources),
    tutors: map(tutors),
  };
  taxonomyAt = Date.now();
  return taxonomyCache;
}

/**
 * Ders/kaynak/hoca id → isim sözlüğü. Bilinmeyen id kendi değeriyle döner.
 * Denemelerin sanal dersi "Deneme" olarak çözülür.
 */
export async function nameLookup() {
  const { subjects, sources, tutors } = await fetchTaxonomy();
  const build = (arr) => {
    const m = new Map(arr.map((x) => [x.id, x.name ?? x.id]));
    return (id) => (id ? (m.get(id) ?? `(silinmiş: ${id.slice(0, 6)})`) : null);
  };
  const subject = build(subjects);
  return {
    subject: (id) => (id === EXAM_SUBJECT_ID ? EXAM_SUBJECT_NAME : subject(id)),
    source: build(sources),
    tutor: build(tutors),
  };
}

const EXAM_SUBJECT = { id: EXAM_SUBJECT_ID, name: EXAM_SUBJECT_NAME };

/**
 * İsim veya id ile ders arar. Türkçe büyük/küçük harf duyarsız, kısmi eşleşme
 * kabul eder ("mat" → "Matematik"). "deneme" senkronlu denemelerin sanal dersine
 * düşer (aynı adda gerçek bir ders yoksa). Bulamazsa null döner.
 */
export async function resolveSubject(query) {
  if (!query) return null;
  const { subjects } = await fetchTaxonomy();
  const byId = subjects.find((s) => s.id === query);
  if (byId) return byId;
  if (query === EXAM_SUBJECT_ID) return EXAM_SUBJECT;
  const q = query.toLocaleLowerCase('tr');
  const exact = subjects.find((s) => (s.name ?? '').toLocaleLowerCase('tr') === q);
  if (exact) return exact;
  if (EXAM_SUBJECT_NAME.toLocaleLowerCase('tr') === q) return EXAM_SUBJECT;
  return subjects.find((s) => (s.name ?? '').toLocaleLowerCase('tr').includes(q)) ?? null;
}

// --- Oturumlar ---

function normalizeSession(doc) {
  const d = doc.data();
  return {
    id: doc.id,
    type: d.type,
    entryMode: d.entryMode,
    subjectId: d.subjectId,
    sourceId: d.sourceId ?? null,
    topicSourceId: d.topicSourceId ?? null,
    startedAt: ts(d.startedAt),
    endedAt: ts(d.endedAt),
    durationSec: d.durationSec ?? 0,
    questionCount: d.questionCount ?? null,
    correctCount: d.correctCount ?? null,
    note: d.note ?? null,
    tutorId: d.tutorId ?? null,
    atSchool: d.atSchool === true,
    // Ders dinleme: yer (okul/dershane/özel ders), okul/dershanede ders sayısı ve
    // aynı günün derslerini bağlayan grup kimliği.
    lecturePlace: d.lecturePlace ?? null,
    lessonCount: d.lessonCount ?? null,
    lectureGroupId: d.lectureGroupId ?? null,
    pauses: Array.isArray(d.pauses)
      ? d.pauses.map((p) => ({ pausedAt: ts(p.pausedAt), resumedAt: ts(p.resumedAt) }))
      : [],
  };
}

/**
 * Verilen aralıktaki oturumlar. Yalnızca `startedAt` üzerinde tek alanlı bir
 * range filtresi kullanır — ders/tür filtreleri bellekte uygulanır, böylece
 * Firestore composite index gerekmez.
 */
export async function fetchSessions({ from, to } = {}) {
  const sessions = await col('sessions');
  let q = sessions.orderBy('startedAt', 'asc');
  if (from) q = q.where('startedAt', '>=', from);
  if (to) q = q.where('startedAt', '<=', to);
  const snap = await q.get();
  return snap.docs.map(normalizeSession).filter((s) => s.startedAt);
}

/** Tüm oturumlar — rekor ve seri hesapları için gerekli. */
export async function fetchAllSessions() {
  return fetchSessions({});
}

// --- Denemeler ---

function normalizeExam(doc) {
  const d = doc.data();
  return {
    id: doc.id,
    kind: d.kind,
    place: d.place,
    name: d.name ?? null,
    takenAt: ts(d.takenAt),
    results: d.results ?? {},
    rank: d.rank ?? null,
    note: d.note ?? null,
    syncStats: d.syncStats === true,
    durationSec: typeof d.durationSec === 'number' ? d.durationSec : null,
    startedAt: ts(d.startedAt),
    endedAt: ts(d.endedAt),
  };
}

/** Tüm denemeler, eskiden yeniye. Deneme verisi küçük; tek sorguda çekilir. */
export async function fetchExams() {
  const exams = await col('exams');
  const snap = await exams.get();
  return snap.docs
    .map(normalizeExam)
    .filter((e) => e.takenAt)
    .sort((a, b) => a.takenAt - b.takenAt);
}

/**
 * İstatistiğin gördüğü kayıtlar: oturumlar + senkronlu denemeler ("Deneme"
 * sanal dersi). Uygulamadaki `useStatsSessions` ile aynı birleşim.
 */
export async function fetchStatsSessions({ from, to } = {}) {
  const [sessions, exams] = await Promise.all([fetchSessions({ from, to }), fetchExams()]);
  const fromExams = exams
    .map(examToSession)
    .filter((s) => s && (!from || s.startedAt >= from) && (!to || s.startedAt <= to));
  if (fromExams.length === 0) return sessions;
  return [...sessions, ...fromExams].sort((a, b) => a.startedAt - b.startedAt);
}

export async function fetchAllStatsSessions() {
  return fetchStatsSessions({});
}

// --- Takvim ---

function normalizeCalendarItem(doc) {
  const d = doc.data();
  const base = {
    id: doc.id,
    kind: d.kind,
    note: d.note ?? null,
    color: d.color ?? null,
  };
  if (d.kind === 'task') {
    return {
      ...base,
      title: d.title ?? '(başlıksız)',
      dueAt: ts(d.dueAt),
      completed: d.completed === true,
      completedAt: ts(d.completedAt),
    };
  }
  const timed = {
    ...base,
    startsAt: ts(d.startsAt),
    endsAt: ts(d.endsAt),
    allDay: d.allDay === true,
  };
  if (d.kind === 'studyPlan') {
    return {
      ...timed,
      type: d.type,
      subjectId: d.subjectId,
      sourceId: d.sourceId ?? null,
      topicSourceId: d.topicSourceId ?? null,
      questionCount: d.questionCount ?? null,
      correctCount: d.correctCount ?? null,
      completion: d.completion ?? 0,
    };
  }
  return {
    ...timed,
    templateId: d.templateId ?? null,
    title: d.title ?? null,
    selectedOptionIds: d.selectedOptionIds ?? [],
  };
}

/**
 * Takvim öğeleri. Görevler `dueAt`, diğerleri `startsAt` alanına göre
 * tarihlendiği için tek sorguyla filtrelenemez; hepsi çekilip bellekte süzülür.
 * Takvim verisi küçük olduğu için bu kabul edilebilir.
 */
export async function fetchCalendarItems({ from, to, kind } = {}) {
  const items = await col('calendarItems');
  const snap = await items.get();
  const all = snap.docs.map(normalizeCalendarItem);
  return all
    .filter((it) => (kind ? it.kind === kind : true))
    .filter((it) => {
      const when = it.kind === 'task' ? it.dueAt : it.startsAt;
      if (!when) return false;
      if (from && when < from) return false;
      if (to && when > to) return false;
      return true;
    })
    .sort((a, b) => {
      const at = (a.kind === 'task' ? a.dueAt : a.startsAt).getTime();
      const bt = (b.kind === 'task' ? b.dueAt : b.startsAt).getTime();
      return at - bt;
    });
}

/** Şablon adlarını çözmek için: templateId → { name, optionLabel(id) }. */
export async function fetchEventTemplates() {
  const templates = await col('eventTemplates');
  const snap = await templates.get();
  return snap.docs.map((d) => ({ id: d.id, ...d.data(), createdAt: undefined }));
}

/**
 * Takvime tek öğe ekler — sunucudaki tek yazma işlemi. Alanlar
 * `calendar-write.mjs` içinde doğrulanmış gelir; Date değerleri Timestamp'e
 * çevrilir, `createdAt` sunucu saatiyle eklenir. Yalnızca bu kullanıcının
 * `calendarItems` koleksiyonuna yeni doküman ekler; güncelleme/silme yapmaz.
 */
export async function addCalendarItem(fields) {
  const items = await col('calendarItems');
  const data = {};
  for (const [key, value] of Object.entries(fields)) {
    data[key] = value instanceof Date ? Timestamp.fromDate(value) : value;
  }
  data.createdAt = FieldValue.serverTimestamp();
  const ref = await items.add(data);
  return ref.id;
}

// --- Ayarlar ---

export async function fetchWeeklyGoals() {
  const snap = await settingsDoc('weeklyGoals');
  if (!snap.exists) return null;
  const d = snap.data();
  return {
    questionCount: d.questionCount ?? 0,
    studyHours: d.studyHours ?? 0,
    updatedAt: ts(d.updatedAt),
  };
}

/** Okul/dershane ders süreleri (dakika); kayıt yoksa varsayılanlar. */
export async function fetchStatsSettings() {
  const snap = await settingsDoc('statsDisplay');
  const d = snap.exists ? snap.data() : {};
  return {
    schoolLessonMin: d.schoolLessonMin ?? DEFAULT_STATS_SETTINGS.schoolLessonMin,
    courseLessonMin: d.courseLessonMin ?? DEFAULT_STATS_SETTINGS.courseLessonMin,
  };
}

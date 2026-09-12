// Takvime ekleme: girdiyi doğrular, uygulamanın yazdığı biçimde alanları üretir
// ve kullanıcıya gösterilecek önizleme satırlarını hazırlar. Firestore'a
// dokunmaz; yazma `firestore.mjs` içindeki `addCalendarItem` ile yapılır.
//
// DİKKAT: Alanlar `src/lib/db.ts` (addCalendarEvent / addCalendarTask /
// addCalendarStudyPlan), kurallar `src/components/calendar/ItemFormModal.tsx`
// (zaman çözümü, zorunlu alanlar) ile aynıdır; orası değişirse burası da
// güncellenmeli.

import { SESSION_TYPE_LABEL, isQuestionTopic, typeHasQuestions } from './rules.mjs';
import { dateKey, fmtDate, fmtHours, fmtTime, parseClock, parseDay } from './time.mjs';

export const CALENDAR_KIND_LABEL = {
  event: 'Etkinlik',
  task: 'Görev',
  studyPlan: 'Ders programı',
};

const lower = (s) => (s ?? '').trim().toLocaleLowerCase('tr');

/**
 * Yazma için ad çözümü: okumadaki gibi "ilk eşleşen" seçilmez. Tam ad (ya da
 * id) tek kayda uyuyorsa o; değilse kısmi ad tek kayda uyuyorsa o. Birden çok
 * kayda uyan ad hata verir — model tahmin etmek yerine kullanıcıya sormalı.
 */
export function resolveStrict(list, query, label) {
  const byId = list.find((x) => x.id === query);
  if (byId) return byId;
  const q = lower(query);
  if (!q) throw new Error(`${label} adı boş olamaz.`);
  const exact = list.filter((x) => lower(x.name) === q);
  if (exact.length === 1) return exact[0];
  const partial = exact.length > 1 ? exact : list.filter((x) => lower(x.name).includes(q));
  if (partial.length === 1) return partial[0];
  if (partial.length > 1) {
    const names = partial.map((x) => `"${x.name}"`).join(', ');
    throw new Error(
      `"${query}" birden fazla ${label} ile eşleşiyor: ${names}. Kullanıcıya hangisi olduğunu sor.`,
    );
  }
  throw new Error(`"${query}" adında ${label} bulunamadı. gohard_taxonomy ile listeye bak.`);
}

/** Etkinlik ve ders programının zamanı (ItemFormModal.resolveTimes ile aynı). */
function resolveTimes(input) {
  const day = parseDay(input.date);
  if (input.allDay) {
    const endDay = input.endDate ? parseDay(input.endDate) : day;
    if (endDay < day) throw new Error('Bitiş günü (endDate) başlangıç gününden önce olamaz.');
    return {
      start: new Date(`${dateKey(day)}T00:00:00`),
      end: new Date(`${dateKey(endDay)}T23:59:59`),
    };
  }
  if (!input.startTime) {
    throw new Error('Başlangıç saati (startTime) zorunlu; tüm gün için allDay: true ver.');
  }
  const s = parseClock(input.startTime);
  const start = new Date(day);
  start.setHours(s.h, s.m, 0, 0);
  let end;
  if (input.endTime) {
    const e = parseClock(input.endTime);
    end = new Date(day);
    end.setHours(e.h, e.m, 0, 0);
    // Bitiş başlangıçtan önce/eşitse gece yarısını geçmiş say → +1 gün.
    if (end.getTime() <= start.getTime()) end = new Date(end.getTime() + 86_400_000);
  } else if (input.durationMin) {
    end = new Date(start.getTime() + input.durationMin * 60_000);
  } else {
    throw new Error('Bitiş saati (endTime) ya da süre (durationMin) zorunlu.');
  }
  return { start, end };
}

function whenText(start, end, allDay) {
  if (allDay) {
    return dateKey(start) === dateKey(end)
      ? `${fmtDate(start)} (tüm gün)`
      : `${fmtDate(start)} → ${fmtDate(end)} (tüm gün)`;
  }
  const nextDay = dateKey(start) !== dateKey(end) ? ', ertesi gün biter' : '';
  return `${fmtDate(start)} ${fmtTime(start)}-${fmtTime(end)} (${fmtHours((end - start) / 1000)}${nextDay})`;
}

/**
 * Girdiyi doğrulayıp yazılacak alanları üretir. Hatalı ya da eksik girdide
 * anlaşılır bir Error fırlatır.
 *
 * Döner: { kind, fields, range: { start, end }, lines, warnings, note }
 * `fields` içindeki tarihler düz Date'tir; `createdAt` yazarken eklenir.
 */
export function buildCalendarItem(input, { subjects = [], sources = [], templates = [], now = new Date() }) {
  const kind = input.kind;
  if (!CALENDAR_KIND_LABEL[kind]) throw new Error(`Bilinmeyen takvim türü: ${kind}`);
  const note = input.note?.trim() || undefined;
  const lines = [`Tür: ${CALENDAR_KIND_LABEL[kind]}`];
  const warnings = [];
  const withNote = (fields) => (note ? { ...fields, note } : fields);

  if (kind === 'task') {
    const title = input.title?.trim();
    if (!title) throw new Error('Görev için başlık (title) zorunlu.');
    const due = parseDay(input.date);
    if (input.startTime) {
      const t = parseClock(input.startTime);
      due.setHours(t.h, t.m, 0, 0);
    }
    if (input.endTime || input.durationMin || input.allDay || input.endDate) {
      warnings.push('Görevde yalnızca gün ve (istersen) saat kullanılır; bitiş, süre ve tüm gün yok sayıldı.');
    }
    if (dateKey(due) < dateKey(now)) warnings.push('Son tarih geçmişte; görev yine eklenir.');
    lines.push(
      `Başlık: ${title}`,
      `Son tarih: ${fmtDate(due)}${input.startTime ? ` ${fmtTime(due)}` : ''}`,
    );
    return {
      kind,
      fields: withNote({ kind: 'task', title, dueAt: due, completed: false }),
      range: { start: due, end: due },
      lines,
      warnings,
      note,
    };
  }

  const { start, end } = resolveTimes(input);
  const allDay = !!input.allDay;
  if (end < now) warnings.push('Bu zaman geçmişte kaldı; takvime yine eklenir.');

  if (kind === 'event') {
    let head;
    if (input.template) {
      const tpl = resolveStrict(templates, input.template, 'etkinlik şablonu');
      head = { kind: 'event', templateId: tpl.id, selectedOptionIds: [] };
      lines.push(`Şablon: ${tpl.name}`);
      if (input.title) warnings.push('Şablonlu etkinlikte başlık kullanılmaz; uygulama şablon adını gösterir.');
    } else {
      const title = input.title?.trim();
      if (!title) throw new Error('Şablonsuz etkinlik için başlık (title) zorunlu; ya da template ver.');
      head = { kind: 'event', title, selectedOptionIds: [] };
      lines.push(`Başlık: ${title}`);
    }
    lines.push(`Ne zaman: ${whenText(start, end, allDay)}`);
    return {
      kind,
      fields: withNote({ ...head, startsAt: start, endsAt: end, allDay }),
      range: { start, end },
      lines,
      warnings,
      note,
    };
  }

  // kind === 'studyPlan'
  const type = input.sessionType;
  if (!type) throw new Error('Ders programı için çalışma türü (sessionType) zorunlu.');
  if (!input.subject) throw new Error('Ders programı için ders (subject) zorunlu.');
  const subject = resolveStrict(subjects, input.subject, 'ders');
  // Uygulamadaki gibi: dersin kendi kaynakları ve derse bağlı olmayan genel kaynaklar.
  const subjectIds = new Set(subjects.map((s) => s.id));
  const candidates = sources.filter(
    (s) => !s.subjectId || s.subjectId === subject.id || !subjectIds.has(s.subjectId),
  );
  const sourceLabel = `${subject.name} dersine uygun kaynak`;
  if (!input.source) {
    throw new Error(isQuestionTopic(type) ? 'Soru kaynağı (source) zorunlu.' : 'Kaynak (source) zorunlu.');
  }
  const source = resolveStrict(candidates, input.source, sourceLabel);
  let topicSource = null;
  if (isQuestionTopic(type)) {
    if (!input.topicSource) throw new Error('Soru + Konu türünde konu kaynağı (topicSource) zorunlu.');
    topicSource = resolveStrict(candidates, input.topicSource, sourceLabel);
  } else if (input.topicSource) {
    warnings.push('Konu kaynağı yalnızca Soru + Konu türünde kullanılır; yok sayıldı.');
  }
  let questionCount;
  if (input.questionCount != null) {
    if (typeHasQuestions(type)) questionCount = input.questionCount;
    else warnings.push(`${SESSION_TYPE_LABEL[type]} türünde soru sayısı tutulmaz; yok sayıldı.`);
  }

  lines.push(
    `Ders: ${subject.name} · ${SESSION_TYPE_LABEL[type]}`,
    `Kaynak: ${source.name}${topicSource ? ` · konu kaynağı: ${topicSource.name}` : ''}`,
  );
  if (questionCount != null) lines.push(`Hedef: ${questionCount} soru`);
  lines.push(`Ne zaman: ${whenText(start, end, allDay)}`);

  const fields = {
    kind: 'studyPlan',
    type,
    subjectId: subject.id,
    sourceId: source.id,
    completion: 0,
    startsAt: start,
    endsAt: end,
    allDay,
  };
  if (topicSource) fields.topicSourceId = topicSource.id;
  if (questionCount != null) fields.questionCount = questionCount;
  return { kind, fields: withNote(fields), range: { start, end }, lines, warnings, note };
}

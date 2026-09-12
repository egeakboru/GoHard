#!/usr/bin/env node
// GoHard MCP sunucusu — çalışma verisini Claude'a açar. Araçların hepsi okur;
// tek istisna `gohard_calendar_add` (takvime ekleme, önizleme + onay ile).
//
// stdio üzerinden konuşur: protokol stdout'tan akar, bu yüzden buradaki hiçbir
// kod stdout'a yazmamalı. Tüm log `console.error` ile stderr'e gider.
//
// Çalıştırma:  node mcp/server.mjs
// Gereken ortam değişkenleri:  GOHARD_UID veya GOHARD_EMAIL
// İsteğe bağlı:  GOHARD_KEY (service account anahtarının yolu)

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';

import {
  fetchTaxonomy,
  fetchStatsSessions,
  fetchAllStatsSessions,
  fetchExams,
  fetchCalendarItems,
  fetchEventTemplates,
  fetchWeeklyGoals,
  fetchStatsSettings,
  addCalendarItem,
  nameLookup,
  resolveSubject,
} from './firestore.mjs';
import {
  aggregate,
  groupBy,
  groupKeys,
  computeStreaks,
  computeRecords,
  goalProgress,
  hourlyDistribution,
} from './analytics.mjs';
import {
  LECTURE_BUCKETS,
  LECTURE_BUCKET_LABEL,
  LECTURE_PLACE_LABEL,
  SESSION_TYPE_LABEL,
  SESSION_TYPES,
  lectureBucketOf,
  lecturePlaceOf,
  typeHasQuestions,
} from './rules.mjs';
import {
  EXAM_KINDS,
  EXAM_KIND_LABEL,
  EXAM_PLACES,
  EXAM_PLACE_LABEL,
  EXAM_SECTIONS,
  OFFICIAL_DURATION_MIN,
  formatNet,
  hasResults,
  hasSection,
  sectionNet,
  totalNet,
} from './exams.mjs';
import {
  parseDay,
  startOfDay,
  startOfWeek,
  endOfDay,
  addDays,
  dateKey,
  fmtDate,
  fmtTime,
} from './time.mjs';
import { table, text, errorText, statsLine, ratio, fmtHours } from './format.mjs';
import { CALENDAR_KIND_LABEL, buildCalendarItem } from './calendar-write.mjs';

const server = new McpServer({ name: 'gohard', version: '0.3.0' });

const DATE_HINT =
  'YYYY-MM-DD, "today", "tomorrow", "-7d" (7 gün önce), "+14d" (14 gün sonra), "-2w", "-3m", ' +
  '"week" (bu haftanın Pazartesi\'si) veya "month" (bu ayın 1\'i)';

/** Tarih aralığını çözer; hatalı girdide anlaşılır mesaj fırlatır. */
function range(from, to, defFrom, defTo = 'today') {
  return {
    from: parseDay(from ?? defFrom),
    to: parseDay(to ?? defTo, { end: true }),
  };
}

/** Handler'ları ortak hata sarmalayıcısına alır. */
function safe(handler) {
  return async (args) => {
    try {
      return await handler(args ?? {});
    } catch (err) {
      console.error('[gohard-mcp]', err);
      return errorText(`GoHard MCP hatası: ${err.message}`);
    }
  };
}

const typeLabel = (t) => SESSION_TYPE_LABEL[t] ?? t;
const truncate = (s, n) =>
  !s ? '' : [...s].length > n ? `${[...s].slice(0, n - 1).join('')}…` : s;

/** Tür sütunu: ders dinlemede yer ve ders sayısı, denemede tür/yer/sonuç durumu. */
function typeDetail(s) {
  if (s.exam) {
    return [
      `Deneme ${EXAM_KIND_LABEL[s.exam.kind] ?? ''}`.trim(),
      EXAM_PLACE_LABEL[s.exam.place],
      s.exam.pending ? 'sonuç bekleniyor' : null,
    ]
      .filter(Boolean)
      .join(' · ');
  }
  const place = lecturePlaceOf(s);
  return [
    typeLabel(s.type),
    place ? LECTURE_PLACE_LABEL[place] : null,
    s.lessonCount ? `${s.lessonCount} ders` : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

const AXIS_LABEL = {
  subject: 'ders',
  type: 'tür',
  day: 'gün',
  week: 'hafta',
  month: 'ay',
  hour: 'günün saati',
  place: 'ders dinleme yeri',
};

// ---------------------------------------------------------------- taxonomy

server.registerTool(
  'gohard_taxonomy',
  {
    title: 'Ders, kaynak ve hoca listesi',
    description:
      'GoHard hesabındaki dersleri, kaynakları, özel ders hocalarını ve okul/dershane ' +
      'ders sürelerini listeler. Diğer araçların döndürdüğü isimleri doğrulamak veya ' +
      'filtrede kullanılacak ders adını öğrenmek için önce bunu çağır.',
    inputSchema: {},
  },
  safe(async () => {
    const [{ subjects, sources, tutors }, settings] = await Promise.all([
      fetchTaxonomy(),
      fetchStatsSettings(),
    ]);
    const subjectName = new Map(subjects.map((s) => [s.id, s.name]));
    const out = [];

    out.push('## Dersler');
    out.push(
      table(
        ['Ders', 'Renk'],
        subjects.map((s) => [s.name ?? '(isimsiz)', s.color ?? '—']),
        { empty: '(hiç ders tanımlanmamış)' },
      ),
    );

    out.push('\n## Kaynaklar');
    out.push(
      table(
        ['Kaynak', 'Ders'],
        sources.map((s) => [
          s.name ?? '(isimsiz)',
          s.subjectId ? (subjectName.get(s.subjectId) ?? '(silinmiş ders)') : '—',
        ]),
        { empty: '(hiç kaynak tanımlanmamış)' },
      ),
    );

    if (tutors.length) {
      out.push('\n## Hocalar (özel ders)');
      out.push(table(['Hoca'], tutors.map((t) => [t.name ?? '(isimsiz)'])));
    }

    out.push('\n## Ders dinleme');
    out.push(
      table(
        ['Yer', 'Bir ders'],
        [
          ['Okul', `${settings.schoolLessonMin} dk`],
          ['Dershane', `${settings.courseLessonMin} dk`],
        ],
      ),
    );
    out.push(
      '\nOkul/dershane günü ders ders ayrı kayıttır; süre = ders sayısı × ders süresi, ' +
        'aradaki boşluk sayılmaz. Senkronlu denemeler istatistikte "Deneme" adlı sanal ' +
        'ders olarak görünür (filtrede subject: "deneme").',
    );

    return text(out.join('\n'));
  }),
);

// ---------------------------------------------------------------- sessions

server.registerTool(
  'gohard_sessions',
  {
    title: 'Çalışma kayıtlarını listele',
    description:
      'Belirtilen tarih aralığındaki kayıtları tek tek listeler: çalışma oturumları ve ' +
      'istatistiğe yansıyan denemeler ("Deneme" dersi). Tek tek kayıtları görmen ' +
      'gerekmiyorsa gohard_summary daha ucuzdur. Ders dinlemede yer (okul/dershane/özel ' +
      'ders) ve ders sayısı Tür sütunundadır; okul/dershane günü ders ders ayrı satırdır ' +
      'ama tek oturum sayılır. Not: uygulama boş soru sayısını tutmaz; yanlış = soru - ' +
      'doğru varsayılır. Sonucu girilmemiş denemede doğru "—" görünür ve doğru oranına ' +
      'katılmaz. Okulda çözülen oturumlar 0 saniye süreyle kaydedilir, sadece soruları sayılır.',
    inputSchema: {
      from: z.string().optional().describe(`Başlangıç tarihi. ${DATE_HINT}. Varsayılan: -30d`),
      to: z.string().optional().describe(`Bitiş tarihi (dahil). ${DATE_HINT}. Varsayılan: today`),
      subject: z
        .string()
        .optional()
        .describe('Ders adı veya id. Kısmi ad kabul edilir ("mat" → Matematik); "deneme" denemeleri seçer.'),
      type: z
        .enum(SESSION_TYPES)
        .optional()
        .describe('Kayıt türü filtresi (mock = deneme, private = ders dinleme).'),
      limit: z.number().int().min(1).max(500).optional().describe('Varsayılan 100, tavan 500.'),
    },
  },
  safe(async ({ from, to, subject, type, limit }) => {
    const { from: f, to: t } = range(from, to, '-30d');
    const cap = limit ?? 100;

    let sessions = await fetchStatsSessions({ from: f, to: t });
    if (subject) {
      const subj = await resolveSubject(subject);
      if (!subj) return errorText(`"${subject}" adında bir ders bulunamadı. gohard_taxonomy ile listeye bak.`);
      sessions = sessions.filter((s) => s.subjectId === subj.id);
    }
    if (type) sessions = sessions.filter((s) => s.type === type);

    const total = sessions.length;
    const shown = sessions.slice(-cap).reverse(); // en yeniden eskiye
    const names = await nameLookup();

    const rows = shown.map((s) => [
      fmtDate(s.startedAt),
      s.atSchool ? 'okul' : fmtTime(s.startedAt),
      names.subject(s.subjectId) ?? '—',
      typeDetail(s),
      s.atSchool ? '—' : fmtHours(s.durationSec),
      typeHasQuestions(s.type) ? (s.questionCount ?? 0) : '—',
      !typeHasQuestions(s.type) || s.gradedCount === 0 ? '—' : (s.correctCount ?? 0),
      names.source(s.sourceId) ?? (s.tutorId ? names.tutor(s.tutorId) : null) ?? '—',
      truncate(s.note, 30),
    ]);

    const head = `${fmtDate(f)} → ${fmtDate(t)} · ${statsLine(aggregate(sessions))}`;
    const body = table(
      ['Tarih', 'Saat', 'Ders', 'Tür', 'Süre', 'Soru', 'Doğru', 'Kaynak/Hoca', 'Not'],
      rows,
      { align: ['', '', '', '', 'r', 'r', 'r', '', ''] },
    );
    const foot =
      total > shown.length
        ? `\n(${total} kayıttan en yeni ${shown.length} tanesi gösterildi — daralt veya limit'i artır)`
        : '';
    return text(`${head}\n\n${body}${foot}`);
  }),
);

// ---------------------------------------------------------------- summary

server.registerTool(
  'gohard_summary',
  {
    title: 'Çalışma özeti (gruplu)',
    description:
      'Bir tarih aralığındaki çalışmayı gruplayarak özetler: ders, tür, gün, hafta, ay, ' +
      'günün saati veya ders dinleme yeri bazında süre / soru / doğru oranı. Uygulamadaki ' +
      'YKS27 istatistiğiyle aynı veriyi görür: senkronlu denemeler "Deneme" dersi olarak ' +
      'dahildir, sonucu girilmemiş deneme doğru oranına katılmaz. Performans analizi ve ' +
      'trend karşılaştırması için ilk başvurulacak araç.',
    inputSchema: {
      from: z.string().optional().describe(`Başlangıç. ${DATE_HINT}. Varsayılan: -30d`),
      to: z.string().optional().describe(`Bitiş (dahil). ${DATE_HINT}. Varsayılan: today`),
      groupBy: z
        .enum(['subject', 'type', 'day', 'week', 'month', 'hour', 'place'])
        .optional()
        .describe(
          'Gruplama ekseni. hour: süre ve sorular günün saatlerine dakika dakika dağıtılır ' +
            '(uygulamadaki saat grafiği). place: yalnızca ders dinleme, okul/dershane/özel ders ' +
            'bazında. Varsayılan: subject',
        ),
      subject: z
        .string()
        .optional()
        .describe('Tek bir derse daralt (ad veya id). "deneme" senkronlu denemeleri seçer.'),
      includePrivate: z
        .boolean()
        .optional()
        .describe('false verilirse tüm ders dinleme kayıtları çıkarılır. Varsayılan: true (ayrı sütunda gösterilir).'),
      excludeLecture: z
        .array(z.enum(LECTURE_BUCKETS))
        .optional()
        .describe(
          'Yalnızca belirli ders dinleme yerlerini çıkar: school (okul), course (dershane), ' +
            'private (özel ders), other (yeri belirtilmemiş). Uygulamadaki göster/gizle düğmelerinin karşılığı.',
        ),
    },
  },
  safe(async ({ from, to, groupBy: axis, subject, includePrivate, excludeLecture }) => {
    const { from: f, to: t } = range(from, to, '-30d');
    const key = axis ?? 'subject';
    const span = `${fmtDate(f)} → ${fmtDate(t)}`;

    let sessions = await fetchStatsSessions({ from: f, to: t });
    if (subject) {
      const subj = await resolveSubject(subject);
      if (!subj) return errorText(`"${subject}" adında bir ders bulunamadı.`);
      sessions = sessions.filter((s) => s.subjectId === subj.id);
    }
    const hidden = includePrivate === false ? LECTURE_BUCKETS : (excludeLecture ?? []);
    if (hidden.length) {
      sessions = sessions.filter((s) => {
        const bucket = lectureBucketOf(s);
        return !bucket || !hidden.includes(bucket);
      });
    }

    if (sessions.length === 0) {
      return text(`${span} aralığında hiç kayıt yok.`);
    }

    if (key === 'hour') {
      const rows = hourlyDistribution(sessions)
        .filter((r) => r.totalSec >= 60 || r.questions >= 0.5)
        .map((r) => [
          `${String(r.hour).padStart(2, '0')}:00`,
          fmtHours(r.totalSec),
          r.lectureSec >= 60 ? fmtHours(r.lectureSec) : '—',
          r.questions >= 0.5 ? Math.round(r.questions) : '—',
        ]);
      return text(
        `${span} · günün saati bazında\nTOPLAM: ${statsLine(aggregate(sessions))}\n` +
          '(Süre ve sorular oturumun kapladığı saatlere dakika dakika dağıtılır; ' +
          'okul/dershanede yalnızca ders süresi aralığa yayılır.)\n\n' +
          table(['Saat', 'Süre', 'Ders dinleme', 'Soru'], rows, {
            align: ['', 'r', 'r', 'r'],
            empty: '(saat dağılımı yok)',
          }),
      );
    }

    const scope = key === 'place' ? sessions.filter((s) => lectureBucketOf(s)) : sessions;
    if (scope.length === 0) {
      return text(`${span} aralığında ders dinleme kaydı yok.`);
    }

    const names = await nameLookup();
    const label = (k) => {
      if (key === 'subject') return names.subject(k) ?? k;
      if (key === 'type') return typeLabel(k);
      if (key === 'week') return `${k} haftası`;
      if (key === 'place') return LECTURE_BUCKET_LABEL[k] ?? k;
      return k;
    };

    const groups = groupBy(scope, groupKeys[key]);
    groups.sort((a, b) =>
      key === 'subject' || key === 'type' || key === 'place'
        ? b.stats.totalSec - a.stats.totalSec
        : String(a.key).localeCompare(String(b.key)),
    );

    const rows = groups.map((g) => [
      label(g.key),
      fmtHours(g.stats.totalSec),
      g.stats.privateSec > 0 ? fmtHours(g.stats.privateSec) : '—',
      g.stats.totalQuestions || '—',
      g.stats.totalCorrect || '—',
      ratio(g.stats.totalCorrect, g.stats.gradedQuestions),
      g.stats.sessionCount,
    ]);

    const header = `${span} · ${AXIS_LABEL[key]} bazında\nTOPLAM: ${statsLine(aggregate(scope))}`;
    return text(
      `${header}\n\n${table(
        [key === 'day' || key === 'week' || key === 'month' ? 'Dönem' : 'Grup', 'Süre', 'Ders dinleme', 'Soru', 'Doğru', 'Oran', 'Oturum'],
        rows,
        { align: ['', 'r', 'r', 'r', 'r', 'r', 'r'] },
      )}`,
    );
  }),
);

// ---------------------------------------------------------------- goals

server.registerTool(
  'gohard_goals',
  {
    title: 'Haftalık hedef ve gerçekleşen',
    description:
      'Haftalık soru ve çalışma saati hedeflerini o haftanın gerçekleşen verisiyle ' +
      'karşılaştırır; kalan miktarı ve günlük gereken tempoyu verir. Hafta Pazartesi başlar. ' +
      'Senkronlu denemelerin süresi ve soruları dahildir; ders dinleme süresi hedefe sayılmaz.',
    inputSchema: {
      weekOf: z
        .string()
        .optional()
        .describe(`Hangi haftaya bakılacağı — o haftaya düşen herhangi bir gün. ${DATE_HINT}. Varsayılan: bu hafta`),
    },
  },
  safe(async ({ weekOf }) => {
    const anchor = parseDay(weekOf ?? 'today');
    const ws = startOfWeek(anchor);
    const we = endOfDay(addDays(ws, 6));

    const [goals, sessions] = await Promise.all([
      fetchWeeklyGoals(),
      fetchStatsSessions({ from: ws, to: we }),
    ]);

    if (!goals) {
      return text(
        `Haftalık hedef tanımlanmamış (users/{uid}/settings/weeklyGoals yok).\n` +
          `${fmtDate(ws)} → ${fmtDate(we)} gerçekleşen: ${statsLine(aggregate(sessions))}`,
      );
    }

    const p = goalProgress(goals, sessions);
    const now = new Date();
    const inThisWeek = now >= ws && now <= we;
    const daysLeft = inThisWeek
      ? Math.max(0, 7 - Math.floor((now - ws) / 86_400_000))
      : 0;

    const rows = [
      [
        'Çalışma',
        fmtHours(p.ownSec),
        `${goals.studyHours}sa`,
        p.timePct == null ? '—' : `%${p.timePct.toFixed(0)}`,
        fmtHours(p.timeRemainingSec),
      ],
      [
        'Soru',
        String(p.stats.totalQuestions),
        String(goals.questionCount),
        p.questionPct == null ? '—' : `%${p.questionPct.toFixed(0)}`,
        String(p.questionsRemaining),
      ],
    ];

    const out = [
      `Hafta: ${fmtDate(ws)} → ${fmtDate(we)}`,
      '',
      table(['', 'Gerçekleşen', 'Hedef', 'Tamamlanma', 'Kalan'], rows, {
        align: ['', 'r', 'r', 'r', 'r'],
      }),
    ];

    if (inThisWeek && daysLeft > 0) {
      out.push(
        '',
        `Haftanın kalan günü: ${daysLeft}. Hedefi tutturmak için günde ` +
          `${fmtHours(p.timeRemainingSec / daysLeft)} ve ` +
          `${Math.ceil(p.questionsRemaining / daysLeft)} soru gerekiyor.`,
      );
    }
    if (p.stats.privateSec > 0) {
      out.push(`(Ek olarak ${fmtHours(p.stats.privateSec)} ders dinleme — hedefe sayılmadı.)`);
    }
    return text(out.join('\n'));
  }),
);

// ---------------------------------------------------------------- records

server.registerTool(
  'gohard_records',
  {
    title: 'Rekorlar ve çalışma serisi',
    description:
      'En iyi günler (bu hafta / bu ay / tüm zamanlar), en çok çalışılan hafta (Pazartesi–' +
      'Pazar) ve ay, ders bazlı zirveler ve ardışık çalışma günü serisi. Ders dinleme süresi ' +
      'rekorlara yarım sayılır; senkronlu denemeler dahildir.',
    inputSchema: {},
  },
  safe(async () => {
    const all = await fetchAllStatsSessions();
    if (all.length === 0) return text('Henüz hiç kayıt yok.');

    const names = await nameLookup();
    const rec = computeRecords(all);
    const streak = computeStreaks(all);
    const totals = aggregate(all);

    const cell = (r, fmt) => (r ? `${fmt(r.value)} (${r.key})` : '—');
    const overall = [
      ['Bu hafta', cell(rec.week.studyTime, fmtHours), cell(rec.week.questions, String)],
      ['Bu ay', cell(rec.month.studyTime, fmtHours), cell(rec.month.questions, String)],
      ['Tüm zamanlar', cell(rec.allTime.studyTime, fmtHours), cell(rec.allTime.questions, String)],
    ];

    const periodCell = (r, fmt, fmtKey) => (r ? `${fmt(r.value)} (${fmtKey(r.key)})` : '—');
    const weekKey = (k) => `${k} haftası`;
    const monthKey = (k) => k.slice(0, 7);
    const periods = [
      [
        'Hafta',
        periodCell(rec.bestWeek.studyTime, fmtHours, weekKey),
        periodCell(rec.bestWeek.questions, String, weekKey),
      ],
      [
        'Ay',
        periodCell(rec.bestMonth.studyTime, fmtHours, monthKey),
        periodCell(rec.bestMonth.questions, String, monthKey),
      ],
    ];

    const bySubject = rec.bySubject.slice(0, 12).map((s) => [
      names.subject(s.subjectId) ?? '—',
      cell(s.allTime.studyTime, fmtHours),
      cell(s.allTime.questions, String),
    ]);

    const first = all[0].startedAt;
    return text(
      [
        `Seri: ${streak.current} gün (en uzun: ${streak.longest} gün)`,
        `Toplam ${totals.sessionCount} oturum, ilk kayıt ${fmtDate(first)}`,
        'Ders dinleme süresi rekorlara yarım sayılır.',
        '',
        '## En iyi gün',
        table(['Dönem', 'En çok çalışma', 'En çok soru'], overall),
        '',
        '## En çok çalışılan hafta ve ay (tüm zamanlar)',
        table(['', 'En çok çalışma', 'En çok soru'], periods),
        '',
        '## Ders bazlı zirveler (tüm zamanlar)',
        table(['Ders', 'En çok çalışma', 'En çok soru'], bySubject),
      ].join('\n'),
    );
  }),
);

// ---------------------------------------------------------------- exams

server.registerTool(
  'gohard_exams',
  {
    title: 'Denemeler (TYT/AYT netleri)',
    description:
      'Deneme sayfasındaki TYT/AYT denemelerini bölüm bölüm netleriyle listeler: yer, ad, ' +
      'toplam net, sıralama. Net = doğru − yanlış/4. Sonucu girilmemiş denemeler "bekliyor" ' +
      'görünür ve ortalamaya katılmaz. "YKS27" sütunu denemenin çalışma istatistiklerine ' +
      '(gohard_summary / gohard_records) sayılan süresini gösterir; "hayır" olanlar senkron ' +
      'öncesi eklenmiştir ve istatistiğe yansımaz.',
    inputSchema: {
      from: z.string().optional().describe(`Başlangıç. ${DATE_HINT}. Varsayılan: tüm zamanlar`),
      to: z.string().optional().describe(`Bitiş (dahil). ${DATE_HINT}. Varsayılan: today`),
      kind: z.enum(EXAM_KINDS).optional().describe('tyt veya ayt'),
      place: z.enum(EXAM_PLACES).optional().describe('school (okul), course (dershane), home (ev)'),
      limit: z
        .number()
        .int()
        .min(1)
        .max(200)
        .optional()
        .describe('Tür başına gösterilecek en yeni deneme sayısı. Varsayılan 30.'),
    },
  },
  safe(async ({ from, to, kind, place, limit }) => {
    const f = from ? parseDay(from) : null;
    const t = parseDay(to ?? 'today', { end: true });
    const cap = limit ?? 30;
    const span = `${f ? fmtDate(f) : 'ilk kayıt'} → ${fmtDate(t)}`;

    const exams = (await fetchExams()).filter(
      (e) =>
        (!f || e.takenAt >= f) &&
        e.takenAt <= t &&
        (!kind || e.kind === kind) &&
        (!place || e.place === place),
    );
    if (exams.length === 0) return text(`${span} aralığında deneme yok.`);

    const out = [];
    for (const k of kind ? [kind] : EXAM_KINDS) {
      const list = exams.filter((e) => e.kind === k);
      if (list.length === 0) continue;
      const graded = list.filter(hasResults);
      const pending = list.length - graded.length;
      const nets = graded.map(totalNet);

      out.push(
        `## ${EXAM_KIND_LABEL[k]} · ${list.length} deneme${pending ? ` (${pending} sonuç bekleniyor)` : ''}`,
      );
      if (nets.length) {
        const avg = nets.reduce((a, b) => a + b, 0) / nets.length;
        const ranked = graded.filter((e) => e.rank != null);
        out.push(
          `Ortalama ${formatNet(avg)} net · en iyi ${formatNet(Math.max(...nets))} · ` +
            `son ${formatNet(nets[nets.length - 1])}` +
            (ranked.length
              ? ` · en iyi sıra ${Math.min(...ranked.map((e) => e.rank)).toLocaleString('tr-TR')}`
              : ''),
        );
      } else {
        out.push('Henüz sonucu girilmiş deneme yok.');
      }

      const sections = EXAM_SECTIONS[k];
      const shown = list.slice(-cap).reverse(); // en yeniden eskiye
      const rows = shown.map((e) => [
        fmtDate(e.takenAt),
        EXAM_PLACE_LABEL[e.place] ?? e.place ?? '—',
        truncate(e.name, 20) || '—',
        ...sections.map((s) => (hasSection(e, s) ? formatNet(sectionNet(e, s)) : '—')),
        hasResults(e) ? formatNet(totalNet(e)) : 'bekliyor',
        e.rank != null ? e.rank.toLocaleString('tr-TR') : '—',
        e.syncStats ? fmtHours(e.durationSec ?? OFFICIAL_DURATION_MIN[k] * 60) : 'hayır',
      ]);
      out.push('');
      out.push(
        table(
          ['Tarih', 'Yer', 'Ad', ...sections.map((s) => s.short), 'Toplam', 'Sıra', 'YKS27'],
          rows,
          { align: ['', '', '', ...sections.map(() => 'r'), 'r', 'r', 'r'] },
        ),
      );
      if (list.length > shown.length) {
        out.push(`(${list.length} denemeden en yeni ${shown.length} tanesi gösterildi)`);
      }
      out.push('');
    }
    return text(`${span}\n\n${out.join('\n').trimEnd()}`);
  }),
);

// ---------------------------------------------------------------- calendar

server.registerTool(
  'gohard_calendar',
  {
    title: 'Takvim öğeleri',
    description:
      'Takvimdeki etkinlikleri, görevleri ve planlanmış çalışma oturumlarını ' +
      '(ders programı) listeler. Ders programlarında tamamlanma yüzdesi, ' +
      'görevlerde tamamlandı bilgisi yer alır.',
    inputSchema: {
      from: z.string().optional().describe(`Başlangıç. ${DATE_HINT}. Varsayılan: today`),
      to: z.string().optional().describe(`Bitiş (dahil). ${DATE_HINT}. Varsayılan: 14 gün sonrası`),
      kind: z
        .enum(['event', 'task', 'studyPlan'])
        .optional()
        .describe('Tek bir türe daralt.'),
    },
  },
  safe(async ({ from, to, kind }) => {
    const f = parseDay(from ?? 'today');
    const t = to ? parseDay(to, { end: true }) : endOfDay(addDays(new Date(), 14));

    const [items, names, templates] = await Promise.all([
      fetchCalendarItems({ from: f, to: t, kind }),
      nameLookup(),
      fetchEventTemplates(),
    ]);
    if (items.length === 0) {
      return text(`${fmtDate(f)} → ${fmtDate(t)} aralığında takvim öğesi yok.`);
    }
    const templateName = new Map(templates.map((x) => [x.id, x.name]));

    const rows = items.map((it) => {
      if (it.kind === 'task') {
        return [
          fmtDate(it.dueAt),
          fmtTime(it.dueAt),
          'Görev',
          it.title,
          it.completed ? 'tamam' : 'bekliyor',
          truncate(it.note, 30),
        ];
      }
      if (it.kind === 'studyPlan') {
        const q = typeHasQuestions(it.type) && it.questionCount ? ` · ${it.questionCount} soru` : '';
        return [
          fmtDate(it.startsAt),
          it.allDay ? 'tüm gün' : `${fmtTime(it.startsAt)}-${fmtTime(it.endsAt)}`,
          'Program',
          `${names.subject(it.subjectId) ?? '—'} · ${typeLabel(it.type)} · ${names.source(it.sourceId) ?? '—'}${q}`,
          `%${it.completion}`,
          truncate(it.note, 30),
        ];
      }
      const title = it.title ?? templateName.get(it.templateId) ?? '(başlıksız)';
      return [
        fmtDate(it.startsAt),
        it.allDay ? 'tüm gün' : `${fmtTime(it.startsAt)}-${fmtTime(it.endsAt)}`,
        'Etkinlik',
        title,
        '—',
        truncate(it.note, 30),
      ];
    });

    return text(
      `${fmtDate(f)} → ${fmtDate(t)} · ${items.length} öğe\n\n${table(
        ['Tarih', 'Saat', 'Tür', 'İçerik', 'Durum', 'Not'],
        rows,
      )}`,
    );
  }),
);

// ---------------------------------------------------------------- calendar add

// Önizlemesi alınmadan onaylanan yazmayı reddetmek için: aynı parametrelerle
// alınmış önizleme 30 dk geçerlidir ve tek bir yazmada kullanılır.
const PREVIEW_TTL_MS = 30 * 60_000;
const previews = new Map();

function previewKey(input) {
  return JSON.stringify(
    Object.keys(input)
      .filter((k) => k !== 'confirm' && input[k] !== undefined && input[k] !== '')
      .sort()
      .map((k) => [k, input[k]]),
  );
}

const lower = (s) => (s ?? '').trim().toLocaleLowerCase('tr');

/** Aynı aralıktaki mevcut öğeler; birebir aynısı varsa çift kayıt uyarısı. */
function clashWarnings(built, items, names, templateName) {
  if (built.kind === 'task') {
    const dup = items.find(
      (it) =>
        it.kind === 'task' &&
        lower(it.title) === lower(built.fields.title) &&
        dateKey(it.dueAt) === dateKey(built.fields.dueAt),
    );
    return dup ? [`Aynı gün "${dup.title}" adlı bir görev zaten var; çift kayıt olabilir.`] : [];
  }
  const { start, end } = built.range;
  const out = [];
  for (const it of items) {
    if (it.kind === 'task' || !it.startsAt || !it.endsAt) continue;
    if (!(it.startsAt < end && it.endsAt > start)) continue;
    const label =
      it.kind === 'studyPlan'
        ? `${names.subject(it.subjectId) ?? '—'} (${typeLabel(it.type)})`
        : (it.title ?? templateName.get(it.templateId) ?? '(başlıksız)');
    const when = it.allDay ? 'tüm gün' : `${fmtTime(it.startsAt)}-${fmtTime(it.endsAt)}`;
    const same =
      it.kind === built.kind &&
      it.startsAt.getTime() === start.getTime() &&
      it.endsAt.getTime() === end.getTime();
    out.push(
      same
        ? `Aynı saatte aynı türde "${label}" zaten var; çift kayıt olabilir.`
        : `Bu aralıkta takvimde "${label}" var (${when}).`,
    );
  }
  return out;
}

server.registerTool(
  'gohard_calendar_add',
  {
    title: 'Takvime ekle',
    description:
      'Takvime tek bir öğe ekler: etkinlik (event), görev (task) ya da ders programı ' +
      '(studyPlan = planlanmış çalışma oturumu). İKİ ADIMLIDIR: önce confirm VERMEDEN çağır; ' +
      'hiçbir şey yazılmaz, çözülmüş ders/kaynak adları, saatler ve çakışma uyarılarıyla bir ' +
      'önizleme döner. Önizlemeyi kullanıcıya göster; kullanıcı açıkça onaylarsa AYNI ' +
      'parametrelerle confirm: true ile tekrar çağır. Parametre değişirse yeniden önizleme al. ' +
      'Ders ya da kaynak adı birden fazla kayda uyuyorsa hata döner: tahmin etme, kullanıcıya ' +
      'hangisi olduğunu sor. Düzenleme ve silme yapmaz; yanlış eklenen öğe uygulamadan silinir.',
    inputSchema: {
      kind: z
        .enum(['event', 'task', 'studyPlan'])
        .describe('event = etkinlik, task = görev, studyPlan = ders programı'),
      date: z.string().describe(`Gün. ${DATE_HINT}`),
      startTime: z
        .string()
        .optional()
        .describe('Başlangıç saati HH:MM. Etkinlik ve ders programında tüm gün değilse zorunlu; görevde son saat (opsiyonel).'),
      endTime: z
        .string()
        .optional()
        .describe('Bitiş saati HH:MM. Başlangıçtan önceyse ertesi gün biter.'),
      durationMin: z
        .number()
        .int()
        .min(1)
        .max(1440)
        .optional()
        .describe('endTime yerine süre (dakika).'),
      allDay: z.boolean().optional().describe('Tüm gün (etkinlik ve ders programı).'),
      endDate: z
        .string()
        .optional()
        .describe(`Tüm gün öğe birden çok güne yayılıyorsa son gün. ${DATE_HINT}`),
      title: z.string().max(200).optional().describe('Görev ve şablonsuz etkinlik başlığı.'),
      template: z
        .string()
        .optional()
        .describe('Etkinlik şablonunun adı (şablon seçenekleri işaretlenmez).'),
      sessionType: z
        .enum(SESSION_TYPES)
        .optional()
        .describe(
          'Ders programı türü: question (Soru Çözümü), topic (Konu Çalışma), questionTopic ' +
            '(Soru + Konu), mock (Deneme), review (Yanlış Kontrol), private (Ders Dinleme).',
        ),
      subject: z.string().optional().describe('Ders programı: ders adı (bkz. gohard_taxonomy).'),
      source: z
        .string()
        .optional()
        .describe('Ders programı: kaynak adı; Soru + Konu türünde soru kaynağı.'),
      topicSource: z.string().optional().describe('Soru + Konu türünde konu kaynağı.'),
      questionCount: z
        .number()
        .int()
        .min(0)
        .max(2000)
        .optional()
        .describe('Ders programı: hedef soru sayısı (soru içeren türlerde).'),
      note: z.string().max(500).optional().describe('Not.'),
      confirm: z
        .boolean()
        .optional()
        .describe('Verilmezse yalnızca önizleme döner. Kullanıcı önizlemeyi onayladıktan sonra true ver.'),
    },
    annotations: {
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
  },
  safe(async (input) => {
    const [taxonomy, templates] = await Promise.all([fetchTaxonomy(), fetchEventTemplates()]);
    const built = buildCalendarItem(input, { ...taxonomy, templates, now: new Date() });

    const [names, existing] = await Promise.all([
      nameLookup(),
      fetchCalendarItems({ from: startOfDay(built.range.start), to: endOfDay(built.range.end) }),
    ]);
    const templateName = new Map(templates.map((x) => [x.id, x.name]));
    const warnings = [...built.warnings, ...clashWarnings(built, existing, names, templateName)];

    const body = [...built.lines];
    if (built.note) body.push(`Not: ${built.note}`);
    if (warnings.length) body.push('', 'Uyarılar:', ...warnings.map((w) => `- ${w}`));

    const key = previewKey(input);
    if (!input.confirm) {
      previews.set(key, Date.now() + PREVIEW_TTL_MS);
      return text(
        [
          'ÖNİZLEME: henüz hiçbir şey yazılmadı.',
          '',
          ...body,
          '',
          'Kullanıcı onaylarsa aynı parametrelerle confirm: true ile tekrar çağır.',
        ].join('\n'),
      );
    }

    const expiresAt = previews.get(key);
    if (!expiresAt || expiresAt < Date.now()) {
      return errorText(
        'Bu parametrelerle alınmış geçerli bir önizleme yok; hiçbir şey yazılmadı. Önce confirm ' +
          'vermeden çağırıp önizlemeyi kullanıcıya göster; onaylarsa aynı parametrelerle confirm: true ver.',
      );
    }
    previews.delete(key);
    const id = await addCalendarItem(built.fields);
    return text(
      [
        `Takvime eklendi (${CALENDAR_KIND_LABEL[built.kind]}, id: ${id}).`,
        '',
        ...body,
        '',
        'Uygulamada Takvim sayfasında hemen görünür; yanlışsa oradan silinebilir.',
      ].join('\n'),
    );
  }),
);

// ---------------------------------------------------------------- start

const transport = new StdioServerTransport();
await server.connect(transport);
console.error('[gohard-mcp] hazır');

import { useEffect, useMemo, useRef } from 'react';
import { aggregate, sessionsInHour, sessionsOnDay } from '../../lib/stats';
import { formatDate, formatHours } from '../../lib/time';
import {
  LECTURE_PLACE_LABEL,
  SESSION_TYPE_SHORT,
  lecturePlaceOf,
  typeHasQuestions,
  type Session,
  type Source,
  type Subject,
  type Tutor,
} from '../../types';
import { FALLBACK_COLOR, buildSubjectColorMap } from '../../lib/colors';

type Mode = { kind: 'day'; key: string; date: Date } | { kind: 'hour'; hour: number };

interface Props {
  mode: Mode;
  sessions: Session[]; // filtered (subject/source/range already applied by parent)
  subjects: Subject[];
  sources: Source[];
  tutors: Tutor[];
  onClose: () => void;
}

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function hourLabel(h: number) {
  return `${pad2(h)}:00 – ${pad2((h + 1) % 24)}:00`;
}

function timeOfDay(d: Date) {
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

function pauseSecondsOf(s: Session): number {
  let sum = 0;
  for (const p of s.pauses ?? []) {
    const a = p.pausedAt.toMillis();
    const b = p.resumedAt.toMillis();
    if (Number.isFinite(a) && Number.isFinite(b) && b > a) sum += b - a;
  }
  return Math.floor(sum / 1000);
}

export default function DrilldownPanel({ mode, sessions, subjects, sources, tutors, onClose }: Props) {
  const rootRef = useRef<HTMLElement>(null);

  // Panel grafiklerin altında açıldığında ekran dışında kalabiliyor;
  // açılınca (ve gün/saat değişince) görünür alana kaydır.
  const modeKey = mode.kind === 'day' ? mode.key : mode.hour;
  useEffect(() => {
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    rootRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
  }, [modeKey]);

  // Escape ile kapat.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const colorMap = useMemo(() => buildSubjectColorMap(subjects), [subjects]);
  const subjectName = (id?: string) => subjects.find((x) => x.id === id)?.name ?? '—';
  const sourceName = (id?: string) => sources.find((x) => x.id === id)?.name ?? null;
  const tutorName = (id?: string) => tutors.find((x) => x.id === id)?.name ?? null;
  const subjectColor = (id?: string) => (id ? colorMap[id] || FALLBACK_COLOR : FALLBACK_COLOR);

  const { entries, dayList, total, totalQ, totalC, totalG } = useMemo(() => {
    if (mode.kind === 'day') {
      const list = sessionsOnDay(sessions, mode.key);
      const agg = aggregate(list);
      return {
        entries: list.map((s) => ({ session: s, effectiveSec: s.durationSec })),
        dayList: list,
        total: agg.totalSec,
        totalQ: agg.totalQuestions,
        totalC: agg.totalCorrect,
        totalG: agg.gradedQuestions,
      };
    } else {
      const list = sessionsInHour(sessions, mode.hour);
      const total = list.reduce((s, e) => s + e.effectiveSec, 0);
      let q = 0;
      let c = 0;
      let g = 0;
      for (const { session } of list) {
        if (typeHasQuestions(session.type)) {
          q += session.questionCount ?? 0;
          c += session.correctCount ?? 0;
          g += session.gradedCount ?? session.questionCount ?? 0;
        }
      }
      return {
        entries: list,
        dayList: list.map((e) => e.session),
        total,
        totalQ: q,
        totalC: c,
        totalG: g,
      };
    }
  }, [mode, sessions]);

  // Ders bazlı süre kırılımı (mola hariç)
  const bySubject = useMemo(() => {
    const map: Record<string, number> = {};
    for (const e of entries) {
      map[e.session.subjectId] = (map[e.session.subjectId] || 0) + e.effectiveSec;
    }
    return Object.entries(map)
      .sort((a, b) => b[1] - a[1])
      .map(([id, sec]) => ({ id, sec, pct: total > 0 ? (sec / total) * 100 : 0 }));
  }, [entries, total]);

  const title = mode.kind === 'day' ? formatDate(mode.date) : hourLabel(mode.hour);
  const subtitle =
    mode.kind === 'day'
      ? `${dayList.length} oturum · ${formatHours(total)}`
      : `${entries.length} oturum bu saat diliminde aktifti · ${formatHours(total)}`;

  return (
    <section
      ref={rootRef}
      className="mt-3 bg-white border border-brand-200 rounded-2xl p-5 dark:bg-slate-800 dark:border-brand-500/40 shadow-sm transition-[opacity,transform] duration-200 ease-out-quart"
      style={{ animation: 'drilldown-in 200ms ease-out' }}
    >
      <div className="flex items-start justify-between gap-3 mb-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-brand-700 dark:text-brand-300">
            {mode.kind === 'day' ? 'Gün detayı' : 'Saat dilimi detayı'}
          </p>
          <h3 className="text-lg font-semibold dark:text-slate-100">{title}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{subtitle}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Kapat"
          className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 text-lg leading-none p-1 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
          ✕
        </button>
      </div>

      {/* Özet kartları */}
      <div className="grid grid-cols-3 gap-2 mb-4 text-center">
        <Tile label="Süre" value={formatHours(total)} />
        <Tile label="Soru" value={totalQ.toLocaleString('tr-TR')} />
        <Tile
          label="Doğru"
          value={
            totalG > 0
              ? `${totalC}/${totalG} · %${Math.round((totalC / totalG) * 100)}`
              : '—'
          }
        />
      </div>

      {/* Ders kırılımı */}
      {bySubject.length > 0 && (
        <div className="mb-4">
          <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
            Ders kırılımı
          </p>
          <ul className="space-y-1.5">
            {bySubject.map(({ id, sec, pct }) => (
              <li key={id} className="flex items-center gap-2 text-sm dark:text-slate-200">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ background: subjectColor(id) }}
                />
                <span className="flex-1 min-w-0 truncate">{subjectName(id)}</span>
                <span className="tabular-nums text-slate-500 dark:text-slate-400">
                  {formatHours(sec)} · %{Math.round(pct)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Oturum listesi */}
      {entries.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Bu {mode.kind === 'day' ? 'gün' : 'saat'} için kayıt yok.
        </p>
      ) : (
        <div>
          <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
            Oturumlar
          </p>
          <ul className="divide-y divide-slate-100 dark:divide-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
            {entries.map(({ session: s, effectiveSec }) => {
              const startD = s.startedAt.toDate();
              const endD = s.endedAt.toDate();
              const isQ = typeHasQuestions(s.type);
              const pauseSec = pauseSecondsOf(s);
              const sName = sourceName(s.sourceId);
              const topicName = s.topicSourceId ? sourceName(s.topicSourceId) : null;
              const place = lecturePlaceOf(s);
              const tName = s.type === 'private' ? tutorName(s.tutorId) : null;
              const isPartial =
                mode.kind === 'hour' && effectiveSec < (s.durationSec ?? 0);
              return (
                <li
                  key={s.id}
                  className="px-3 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-700/40"
                >
                  <div className="flex items-center gap-2 mb-1">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ background: subjectColor(s.subjectId) }}
                    />
                    <span className="text-sm font-medium dark:text-slate-100 min-w-0 truncate">
                      {subjectName(s.subjectId)}
                    </span>
                    <span className="text-[10px] uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300">
                      {SESSION_TYPE_SHORT[s.type]}
                    </span>
                    {s.atSchool ? (
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">okulda</span>
                    ) : s.entryMode === 'manual' && (
                      <span className="text-[10px] text-slate-400 dark:text-slate-500">manuel</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                    <span className="tabular-nums">
                      {timeOfDay(startD)}–{timeOfDay(endD)}
                    </span>
                    <span className="tabular-nums font-medium text-slate-800 dark:text-slate-100">
                      {formatHours(effectiveSec)}
                      {isPartial && (
                        <span className="text-slate-400 dark:text-slate-500 font-normal">
                          {' '}
                          / {formatHours(s.durationSec)} toplam
                        </span>
                      )}
                    </span>
                    {pauseSec > 0 && (
                      <span className="text-amber-700 dark:text-amber-300">
                        {(s.pauses?.length ?? 0)} mola · {formatHours(pauseSec)}
                      </span>
                    )}
                    {isQ && (
                      <span>
                        {s.gradedCount === 0
                          ? `${s.questionCount ?? 0} soru · sonuç bekleniyor`
                          : `${s.correctCount ?? 0}/${s.gradedCount ?? s.questionCount ?? 0} doğru`}
                      </span>
                    )}
                    {sName && <span className="text-slate-500">📚 {sName}</span>}
                    {topicName && <span className="text-slate-500">📖 {topicName}</span>}
                    {place && <span className="text-slate-500">{LECTURE_PLACE_LABEL[place]}</span>}
                    {s.lessonCount ? (
                      <span className="text-slate-500">{s.lessonCount} ders</span>
                    ) : null}
                    {tName && <span className="text-slate-500">👤 {tName}</span>}
                    {s.note && (
                      <span className="text-slate-500 italic truncate max-w-[16ch]">
                        “{s.note}”
                      </span>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-slate-50 dark:bg-slate-700/40 rounded-lg px-2 py-2">
      <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className="text-sm font-semibold tabular-nums dark:text-slate-100 mt-0.5">{value}</p>
    </div>
  );
}

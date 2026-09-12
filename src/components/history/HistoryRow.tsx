import type { ReactNode } from 'react';
import { formatTimeOfDay } from '../../lib/calendar';
import { formatHours } from '../../lib/time';
import { activityColor, formatValue } from '../../lib/activities';
import { formatSet, summarizeEntries, WORKOUT_COLOR } from '../../lib/workout';
import {
  EXAM_SECTIONS,
  PLACE_COLOR,
  formatNet,
  formatRank,
  hasResults,
  hasSection,
  sectionNet,
  totalNet,
} from '../../lib/exams';
import { HISTORY_KIND_LABEL, type HistoryEntry } from '../../lib/history';
import { pressable, focusRingNeutral } from '../../lib/ui';
import {
  EXAM_KIND_LABEL,
  EXAM_PLACE_LABEL,
  LECTURE_PLACE_LABEL,
  SESSION_TYPE_LABEL,
  lecturePlaceOf,
  placeHasRank,
  typeHasQuestions,
} from '../../types';

export interface HistoryLookup {
  subjectName: (id: string) => string;
  subjectColor: (id: string) => string;
  sourceName: (id: string) => string | null;
  tutorName: (id: string) => string | null;
}

interface Props {
  entry: HistoryEntry;
  /** "Tümü" görünümünde satırın türü yazılır; tek tür seçiliyken gereksiz. */
  showKind: boolean;
  open: boolean;
  onToggle: () => void;
  onDelete: () => void;
  lookup: HistoryLookup;
}

interface RowView {
  color: string;
  title: string;
  meta: string[];
  /** Denemeler gün olarak tutulur, saatleri yok. */
  time: string | null;
  details: ReactNode;
  deleteLabel: string;
}

const MOODS = ['😞', '🙁', '😐', '🙂', '😄'];

const NOTE = 'text-sm text-slate-600 dark:text-slate-300';

const deleteBtn =
  `mt-1 w-8 h-8 shrink-0 grid place-items-center rounded-lg text-slate-400 hover:bg-red-50 ` +
  `${pressable} ${focusRingNeutral} dark:hover:bg-red-500/10 dark:focus-visible:ring-offset-slate-800`;

/** Kaynağa göre satırın başlığı, özet satırı ve açılınca görünen ayrıntısı. */
function describe(entry: HistoryEntry, lookup: HistoryLookup): RowView {
  switch (entry.source) {
    case 'session': {
      const s = entry.session;
      const subject = lookup.subjectName(s.subjectId);
      const meta: string[] = [SESSION_TYPE_LABEL[s.type]];
      const place = lecturePlaceOf(s);
      if (place) meta.push(LECTURE_PLACE_LABEL[place]);
      if (s.lessonCount) meta.push(`${s.lessonCount} ders`);
      const sources = [s.sourceId, s.topicSourceId]
        .map((id) => (id ? lookup.sourceName(id) : null))
        .filter((name): name is string => !!name);
      if (sources.length > 0) meta.push(sources.join(' + '));
      const tutor = s.tutorId ? lookup.tutorName(s.tutorId) : null;
      if (tutor) meta.push(tutor);
      meta.push(s.atSchool ? 'okulda' : formatHours(s.durationSec));
      if (typeHasQuestions(s.type)) {
        meta.push(`${s.correctCount ?? 0}/${s.questionCount ?? 0} doğru`);
      }
      if (s.entryMode === 'manual' && !s.atSchool) meta.push('manuel');
      return {
        color: lookup.subjectColor(s.subjectId),
        title: subject,
        meta,
        time: formatTimeOfDay(entry.at),
        details: s.note ? <p className={NOTE}>{s.note}</p> : null,
        deleteLabel: `${subject} oturumunu sil`,
      };
    }

    case 'exam': {
      const exam = entry.exam;
      const kindLabel = EXAM_KIND_LABEL[exam.kind];
      const meta = [
        hasResults(exam) ? `${formatNet(totalNet(exam))} net` : 'sonuç bekleniyor',
        EXAM_PLACE_LABEL[exam.place],
      ];
      if (exam.rank != null && placeHasRank(exam.place)) meta.push(`${formatRank(exam.rank)}. sıra`);
      return {
        color: PLACE_COLOR[exam.place],
        title: exam.name ? `${kindLabel} · ${exam.name}` : `${kindLabel} denemesi`,
        meta,
        time: null,
        details: (
          <div className="space-y-1.5">
            <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              {EXAM_SECTIONS[exam.kind].map((section) => (
                <li key={section.id} className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: section.color }}
                  />
                  <span className="text-slate-500 dark:text-slate-400">{section.short}</span>
                  <span className="font-medium tabular-nums text-slate-800 dark:text-slate-100">
                    {hasSection(exam, section) ? formatNet(sectionNet(exam, section)) : '—'}
                  </span>
                </li>
              ))}
            </ul>
            {exam.note && <p className={NOTE}>{exam.note}</p>}
          </div>
        ),
        deleteLabel: `${exam.name ?? kindLabel} denemesini sil`,
      };
    }

    case 'workout': {
      const w = entry.workout;
      const entries = w.entries ?? [];
      const sum = summarizeEntries(entries);
      const meta: string[] = [formatHours(w.durationSec)];
      if (sum.sets > 0) meta.push(`${sum.sets} set`);
      if (sum.volume > 0) meta.push(`${Math.round(sum.volume).toLocaleString('tr-TR')} kg`);
      if (sum.cardioSec > 0) meta.push(`${formatHours(sum.cardioSec)} kardiyo`);
      return {
        color: WORKOUT_COLOR,
        title: w.name,
        meta,
        time: formatTimeOfDay(entry.at),
        details:
          entries.length > 0 || w.note ? (
            <div className="space-y-1.5">
              {entries.length > 0 && (
                <ul className="space-y-1 text-sm">
                  {entries.map((e, i) => (
                    <li key={`${e.exerciseId}-${i}`} className="flex gap-2">
                      <span className="shrink-0 font-medium text-slate-700 dark:text-slate-200">
                        {e.name}
                      </span>
                      <span className="min-w-0 text-slate-500 dark:text-slate-400">
                        {e.type === 'cardio'
                          ? formatHours(e.durationSec ?? 0)
                          : e.sets.map((set) => formatSet(set)).join(', ')}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {w.note && <p className={NOTE}>{w.note}</p>}
            </div>
          ) : null,
        deleteLabel: `${w.name} antrenmanını sil`,
      };
    }

    case 'activityLog': {
      const { log, activity } = entry;
      const name = activity?.name ?? 'Silinmiş aktivite';
      const meta: string[] = [];
      if (log.durationSec > 0) meta.push(formatHours(log.durationSec));
      for (const m of activity?.metrics ?? []) {
        const value = log.values?.[m.id];
        if (value === undefined) continue;
        meta.push(`${m.label}: ${formatValue(m, value)}`);
      }
      if (log.effort != null) meta.push(`zorlanma ${log.effort}/10`);
      if (log.mood != null && MOODS[log.mood - 1]) meta.push(MOODS[log.mood - 1]);
      return {
        color: activityColor(activity),
        title: name,
        meta,
        time: formatTimeOfDay(entry.at),
        details: log.note ? <p className={NOTE}>{log.note}</p> : null,
        deleteLabel: `${name} kaydını sil`,
      };
    }
  }
}

/**
 * Geçmişteki tek satır: renk noktası, başlık, tek satırlık özet, saat. Ayrıntısı
 * olan (not, setler, bölüm netleri) satır dokununca açılır; olmayan düz kalır.
 */
export default function HistoryRow({ entry, showKind, open, onToggle, onDelete, lookup }: Props) {
  const view = describe(entry, lookup);
  const expandable = view.details !== null;

  const summary = (
    <>
      <span
        aria-hidden="true"
        className="mt-1.5 w-2.5 h-2.5 rounded-full shrink-0"
        style={{ backgroundColor: view.color }}
      />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 min-w-0">
          <span className="truncate font-medium text-slate-900 dark:text-slate-100">
            {view.title}
          </span>
          {showKind && (
            <span className="shrink-0 rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-medium leading-none text-slate-600 dark:bg-slate-700 dark:text-slate-300">
              {HISTORY_KIND_LABEL[entry.kind]}
            </span>
          )}
        </span>
        {view.meta.length > 0 && (
          <span className="mt-0.5 block text-sm text-slate-500 dark:text-slate-400">
            {view.meta.join(' · ')}
          </span>
        )}
      </span>
      <span className="mt-0.5 flex shrink-0 items-center gap-1.5 text-xs tabular-nums text-slate-400 dark:text-slate-500">
        {view.time}
        {expandable && (
          <span
            aria-hidden="true"
            className={`inline-block transition-transform duration-200 ease-out-quart ${
              open ? 'rotate-180' : ''
            }`}
          >
            ▾
          </span>
        )}
      </span>
    </>
  );

  return (
    <li className="px-2 py-1.5 sm:px-3">
      <div className="flex items-start gap-1">
        {expandable ? (
          <button
            type="button"
            onClick={onToggle}
            aria-expanded={open}
            className={`flex min-w-0 flex-1 items-start gap-3 rounded-lg px-2 py-2 text-left transition-colors duration-150 ease-out-quart hover:bg-slate-50 dark:hover:bg-slate-700/40 ${focusRingNeutral} dark:focus-visible:ring-offset-slate-800`}
          >
            {summary}
          </button>
        ) : (
          <div className="flex min-w-0 flex-1 items-start gap-3 px-2 py-2">{summary}</div>
        )}
        <button
          type="button"
          onClick={onDelete}
          aria-label={view.deleteLabel}
          title="Sil"
          className={deleteBtn}
        >
          🗑
        </button>
      </div>

      {/* Başlığın hizasından başlar: 8px iç boşluk + 10px nokta + 12px aralık. */}
      {expandable && open && (
        <div
          className="pb-2 pl-[1.875rem] pr-10"
          style={{ animation: 'drilldown-in 180ms cubic-bezier(0.23, 1, 0.32, 1)' }}
        >
          {view.details}
        </div>
      )}
    </li>
  );
}

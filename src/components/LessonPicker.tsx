import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { buildSubjectColorMap, FALLBACK_COLOR } from '../lib/colors';
import { lessonCountTotal, type LessonCounts } from '../lib/lessons';
import { formatHours } from '../lib/time';
import { pressable, focusRingNeutral } from '../lib/ui';
import type { Subject } from '../types';

interface Props {
  subjects: Subject[];
  value: LessonCounts;
  onChange: (next: LessonCounts) => void;
  /** Tek dersin süresi (dakika). */
  lessonMin: number;
  /** Oturumun kapladığı süre; biliniyorsa boş kalan süre gösterilir. */
  spanSec: number | null;
  placeLabel: string;
}

const stepBtn =
  'grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-slate-300 text-base leading-none text-slate-600 hover:bg-slate-100 ' +
  'disabled:opacity-40 disabled:pointer-events-none ' +
  `${pressable} ${focusRingNeutral} ` +
  'dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-800';

/**
 * Okul/dershane günü: her dersten kaç ders dinlendiği. Ders süresi sabittir
 * (Yönet'ten ayarlanır); toplamın dışında kalan süre boş sayılır ve hiçbir
 * kayda yazılmaz.
 */
export default function LessonPicker({
  subjects,
  value,
  onChange,
  lessonMin,
  spanSec,
  placeLabel,
}: Props) {
  const colorMap = useMemo(() => buildSubjectColorMap(subjects), [subjects]);
  const total = lessonCountTotal(value);
  const lessonSec = total * lessonMin * 60;
  const idleSec = spanSec != null ? spanSec - lessonSec : null;
  const over = idleSec != null && idleSec < 0;

  const setCount = (id: string, count: number) => {
    const next = { ...value };
    if (count > 0) next[id] = count;
    else delete next[id];
    onChange(next);
  };

  return (
    <fieldset>
      <legend className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
        Dersler
      </legend>
      <p className="text-xs text-slate-500 mb-2 dark:text-slate-400">
        {placeLabel} dersi {lessonMin} dk; süreyi{' '}
        <Link to="/manage?tab=library" className="underline underline-offset-2">
          Yönet
        </Link>{' '}
        sayfasından değiştirebilirsin. Her dersten kaç ders dinlediğini seç.
      </p>

      {subjects.length === 0 ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">Henüz ders eklenmedi.</p>
      ) : (
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-700 dark:border-slate-700">
          {subjects.map((s) => {
            const count = value[s.id] ?? 0;
            return (
              <li key={s.id} className="flex items-center gap-2 px-3 py-1.5">
                <span
                  aria-hidden="true"
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: colorMap[s.id] || FALLBACK_COLOR }}
                />
                <span
                  className={`min-w-0 flex-1 truncate pl-1 text-sm ${
                    count > 0
                      ? 'font-medium text-slate-900 dark:text-slate-100'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {s.name}
                </span>
                <button
                  type="button"
                  onClick={() => setCount(s.id, count - 1)}
                  disabled={count === 0}
                  aria-label={`${s.name}: bir ders azalt`}
                  className={stepBtn}
                >
                  −
                </button>
                <span className="w-6 text-center text-sm font-medium tabular-nums text-slate-900 dark:text-slate-100">
                  {count}
                </span>
                <button
                  type="button"
                  onClick={() => setCount(s.id, count + 1)}
                  aria-label={`${s.name}: bir ders ekle`}
                  className={stepBtn}
                >
                  +
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <p
        className={`mt-2 text-xs ${over ? 'text-red-600 dark:text-red-400' : 'text-slate-500 dark:text-slate-400'}`}
      >
        {total === 0
          ? 'Henüz ders seçilmedi.'
          : idleSec == null
            ? `${total} ders · ${formatHours(lessonSec)}`
            : over
              ? `${total} ders · ${formatHours(lessonSec)}; oturum süresini ${formatHours(-idleSec)} aşıyor.`
              : `${total} ders · ${formatHours(lessonSec)} derste, ${formatHours(idleSec)} boş (sayılmaz)`}
      </p>
    </fieldset>
  );
}

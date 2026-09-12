import { pressable, focusRing } from '../lib/ui';
import { LECTURE_PLACES, LECTURE_PLACE_LABEL, type LecturePlace } from '../types';

interface Props {
  value: LecturePlace | null;
  onChange: (value: LecturePlace | null) => void;
}

/** Ders dinlemenin yeri. Opsiyonel: seçili olana yeniden dokununca seçim kalkar. */
export default function LecturePlacePicker({ value, onChange }: Props) {
  return (
    <fieldset>
      <legend className="block text-sm font-medium text-slate-700 mb-1 dark:text-slate-200">
        Nerede?{' '}
        <span className="font-normal text-slate-400 dark:text-slate-500">(opsiyonel)</span>
      </legend>
      <div className="grid grid-cols-3 gap-2">
        {LECTURE_PLACES.map((place) => {
          const on = value === place;
          return (
            <button
              key={place}
              type="button"
              aria-pressed={on}
              onClick={() => onChange(on ? null : place)}
              className={`rounded-lg border px-3 py-2 text-sm font-medium ${pressable} ${focusRing} dark:focus-visible:ring-offset-slate-800 ${
                on
                  ? 'border-brand-500 bg-brand-50 text-brand-700 ring-1 ring-brand-500 dark:bg-brand-500/20 dark:text-brand-200'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-700 dark:text-slate-200 dark:hover:bg-slate-600'
              }`}
            >
              {LECTURE_PLACE_LABEL[place]}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

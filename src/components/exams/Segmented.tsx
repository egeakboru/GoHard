import { pressable, focusRing } from '../../lib/ui';

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface Props<T extends string> {
  value: T;
  options: SegmentedOption<T>[];
  onChange: (value: T) => void;
  ariaLabel: string;
  /** `sm` kart içi metrik geçişi, `md` filtre çubuğu. */
  size?: 'sm' | 'md';
  className?: string;
}

// İstatistik sayfasındaki metrik/aralık pill'lerinin genel hâli: deneme
// sayfasında TYT/AYT, Net/Sıralama ve tarih aralığı aynı kontrolü kullanıyor.
export default function Segmented<T extends string>({
  value,
  options,
  onChange,
  ariaLabel,
  size = 'sm',
  className,
}: Props<T>) {
  const small = size === 'sm';
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={
        `flex rounded-lg border bg-slate-100 dark:bg-slate-700/60 ` +
        (small
          ? 'border-slate-200 p-0.5 gap-0.5 dark:border-slate-600'
          : 'border-slate-300 p-1 gap-1 dark:border-slate-600 dark:bg-slate-800') +
        ` ${className ?? ''}`
      }
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={active}
            className={
              `rounded-md font-medium ${pressable} ${focusRing} ` +
              (small ? 'px-2.5 py-1 text-xs ' : 'flex-1 px-2 py-1.5 text-sm ') +
              (active
                ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-600 dark:text-white'
                : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white')
            }
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

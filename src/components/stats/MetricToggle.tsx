import { pressable, focusRing } from '../../lib/ui';

export type BreakdownMetric = 'time' | 'questions';

interface Props {
  value: BreakdownMetric;
  onChange: (metric: BreakdownMetric) => void;
  className?: string;
}

const OPTIONS: Array<{ value: BreakdownMetric; label: string }> = [
  { value: 'time', label: 'Süre' },
  { value: 'questions', label: 'Soru' },
];

// Süre / Soru metrik geçişi: istatistik kartlarında ortak küçük segmented pill.
export default function MetricToggle({ value, onChange, className }: Props) {
  return (
    <div
      role="group"
      aria-label="Dağılım metriği"
      className={`flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 gap-0.5 dark:border-slate-600 dark:bg-slate-700/60 ${className ?? ''}`}
    >
      {OPTIONS.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            aria-pressed={active}
            className={
              `rounded-md px-2.5 py-1 text-xs font-medium ${pressable} ${focusRing} ` +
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

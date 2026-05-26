import type { Subject } from '../types';

interface Props {
  subjects: Subject[];
  value: string;
  onChange: (id: string) => void;
  required?: boolean;
  includeAll?: boolean;
  className?: string;
}

export default function SubjectSelect({ subjects, value, onChange, required, includeAll, className }: Props) {
  return (
    <select
      className={`w-full border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 dark:bg-slate-800 dark:border-slate-600 dark:text-slate-100 ${className ?? ''}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={required}
    >
      <option value="">{includeAll ? 'Tüm dersler' : 'Ders seç…'}</option>
      {subjects.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
        </option>
      ))}
    </select>
  );
}

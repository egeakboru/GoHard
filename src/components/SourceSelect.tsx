import type { Source } from '../types';

interface Props {
  sources: Source[];
  value: string;
  onChange: (id: string) => void;
  subjectId?: string; // optional filter
  includeAll?: boolean;
  placeholder?: string;
  className?: string;
}

export default function SourceSelect({
  sources,
  value,
  onChange,
  subjectId,
  includeAll,
  placeholder,
  className,
}: Props) {
  const filtered = subjectId
    ? sources.filter((s) => !s.subjectId || s.subjectId === subjectId)
    : sources;
  return (
    <select
      className={`w-full border border-slate-300 rounded-lg px-3 py-2 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 dark:bg-slate-800 dark:border-slate-600 dark:text-slate-100 ${className ?? ''}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">{includeAll ? 'Tüm kaynaklar' : placeholder ?? 'Kaynak seç (opsiyonel)'}</option>
      {filtered.map((s) => (
        <option key={s.id} value={s.id}>
          {s.name}
        </option>
      ))}
    </select>
  );
}

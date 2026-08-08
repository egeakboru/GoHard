import type { Source } from '../types';
import { inputBase } from '../lib/ui';

interface Props {
  sources: Source[];
  value: string;
  onChange: (id: string) => void;
  subjectId?: string; // optional filter
  includeAll?: boolean;
  placeholder?: string;
  className?: string;
  required?: boolean;
}

export default function SourceSelect({
  sources,
  value,
  onChange,
  subjectId,
  includeAll,
  placeholder,
  className,
  required,
}: Props) {
  const filtered = subjectId
    ? sources.filter((s) => !s.subjectId || s.subjectId === subjectId)
    : sources;
  return (
    <select
      className={`${inputBase} cursor-pointer ${className ?? ''}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={required}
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

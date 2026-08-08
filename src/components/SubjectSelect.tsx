import type { Subject } from '../types';
import { inputBase } from '../lib/ui';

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
      className={`${inputBase} cursor-pointer ${className ?? ''}`}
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

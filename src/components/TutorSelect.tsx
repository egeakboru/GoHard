import type { Tutor } from '../types';
import { inputBase } from '../lib/ui';

interface Props {
  tutors: Tutor[];
  value: string;
  onChange: (id: string) => void;
  required?: boolean;
  includeAll?: boolean;
  className?: string;
}

export default function TutorSelect({ tutors, value, onChange, required, includeAll, className }: Props) {
  return (
    <select
      className={`${inputBase} cursor-pointer ${className ?? ''}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      required={required}
    >
      <option value="">{includeAll ? 'Tüm hocalar' : 'Hoca seç…'}</option>
      {tutors.map((t) => (
        <option key={t.id} value={t.id}>
          {t.name}
        </option>
      ))}
    </select>
  );
}

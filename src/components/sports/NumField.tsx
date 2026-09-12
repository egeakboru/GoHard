import { useEffect, useRef, useState } from 'react';
import { inputBase } from '../../lib/ui';

interface Props {
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  /** Ondalık kabul edilsin mi (kilo: 62,5). */
  decimal?: boolean;
  placeholder?: string;
  ariaLabel: string;
  disabled?: boolean;
}

function toText(v: number | undefined): string {
  return v == null ? '' : String(v).replace('.', ',');
}

/**
 * Sayı kutusu. Yazılan metin içeride tutulur: "62," yazarken değer 62'ye
 * yuvarlanıp virgül silinmesin. Odak dışındayken dışarıdan gelen değeri
 * (ör. ✓ ile doldurma) gösterir. Mobilde sayısal klavye açılır.
 */
export default function NumField({
  value,
  onChange,
  decimal = false,
  placeholder,
  ariaLabel,
  disabled,
}: Props) {
  const [text, setText] = useState(() => toText(value));
  const focused = useRef(false);

  useEffect(() => {
    if (!focused.current) setText(toText(value));
  }, [value]);

  return (
    <input
      inputMode={decimal ? 'decimal' : 'numeric'}
      value={text}
      placeholder={placeholder}
      aria-label={ariaLabel}
      disabled={disabled}
      onFocus={() => {
        focused.current = true;
      }}
      onBlur={() => {
        focused.current = false;
        setText(toText(value));
      }}
      onChange={(e) => {
        const clean = decimal
          ? e.target.value.replace(/[^0-9.,]/g, '')
          : e.target.value.replace(/[^0-9]/g, '');
        setText(clean);
        const n = Number(clean.replace(',', '.'));
        onChange(clean === '' || !Number.isFinite(n) ? undefined : n);
      }}
      className={`${inputBase} text-center tabular-nums placeholder:text-slate-300 dark:placeholder:text-slate-500`}
    />
  );
}

import { useEffect, useRef, useState } from 'react';
import { PALETTE } from '../lib/colors';
import { pressable, focusRing } from '../lib/ui';

interface Props {
  value: string;
  onChange: (color: string) => void;
  /** Trigger boyutu */
  size?: 'sm' | 'md';
  label?: string;
}

/**
 * Tıklanabilir yuvarlak renk; tıklayınca açılır panelde
 * öntanımlı palet + özel renk seçici (native input) görünür.
 */
export default function ColorPicker({ value, onChange, size = 'md', label }: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [open]);

  const dimensions = size === 'sm' ? 'w-6 h-6' : 'w-8 h-8';

  return (
    <div ref={ref} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`${dimensions} rounded-full border-2 border-white ring-2 ring-slate-200 hover:ring-slate-300 ${pressable} ${focusRing} shadow-sm dark:border-slate-700 dark:ring-slate-600 dark:hover:ring-slate-500`}
        style={{ backgroundColor: value }}
        title={label ?? 'Renk seç'}
        aria-label={label ?? 'Renk seç'}
      />
      {open && (
        <div className="absolute z-20 mt-2 left-0 bg-white border border-slate-200 rounded-xl shadow-lg p-3 w-56 dark:bg-slate-800 dark:border-slate-700 dark:shadow-black/40">
          <div className="grid grid-cols-5 gap-2 mb-3">
            {PALETTE.map((c) => {
              const selected = c.toLowerCase() === value.toLowerCase();
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => {
                    onChange(c);
                    setOpen(false);
                  }}
                  className={`w-8 h-8 rounded-full ring-offset-white dark:ring-offset-slate-800 ${pressable} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-brand-500 ${
                    selected
                      ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-slate-100'
                      : 'hover:scale-110'
                  }`}
                  style={{ backgroundColor: c }}
                  title={c}
                  aria-label={c}
                />
              );
            })}
          </div>
          <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer dark:text-slate-300">
            <input
              type="color"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              className="w-7 h-7 rounded border border-slate-200 cursor-pointer dark:border-slate-600 dark:bg-slate-700"
            />
            <span>Özel renk</span>
          </label>
        </div>
      )}
    </div>
  );
}

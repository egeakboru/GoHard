import { useEffect, useRef, useState } from 'react';
import type { Subject } from '../types';

interface Props {
  subjects: Subject[];
  value: string[];
  onChange: (ids: string[]) => void;
  className?: string;
}

export default function MultiSubjectSelect({ subjects, value, onChange, className }: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [open]);

  const selectedSet = new Set(value);
  const toggle = (id: string) => {
    if (selectedSet.has(id)) onChange(value.filter((v) => v !== id));
    else onChange([...value, id]);
  };

  const label =
    value.length === 0
      ? 'Tüm dersler'
      : value.length === 1
        ? subjects.find((s) => s.id === value[0])?.name ?? '1 ders'
        : `${value.length} ders`;

  return (
    <div ref={rootRef} className={`relative ${className ?? ''}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="w-full border border-slate-300 rounded-lg px-3 py-2 bg-white text-left focus:outline-none focus:ring-2 focus:ring-brand-500 flex items-center justify-between gap-2 dark:bg-slate-800 dark:border-slate-600"
      >
        <span
          className={`truncate ${value.length === 0 ? 'text-slate-500 dark:text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}
        >
          {label}
        </span>
        <span className="text-slate-400 text-xs shrink-0 dark:text-slate-500">▾</span>
      </button>
      {open && (
        <div className="absolute z-20 mt-1 left-0 right-0 bg-white border border-slate-200 rounded-lg shadow-lg max-h-72 overflow-auto dark:bg-slate-800 dark:border-slate-700 dark:shadow-black/40">
          <div className="px-3 py-2 border-b border-slate-100 flex items-center justify-between text-xs dark:border-slate-700">
            <button
              type="button"
              className="text-brand-600 hover:underline disabled:text-slate-300 disabled:no-underline dark:text-brand-400 dark:disabled:text-slate-600"
              onClick={() => onChange(subjects.map((s) => s.id))}
              disabled={subjects.length === 0 || value.length === subjects.length}
            >
              Tümünü seç
            </button>
            <button
              type="button"
              className="text-slate-500 hover:underline disabled:text-slate-300 disabled:no-underline dark:text-slate-400 dark:disabled:text-slate-600"
              onClick={() => onChange([])}
              disabled={value.length === 0}
            >
              Temizle
            </button>
          </div>
          {subjects.length === 0 ? (
            <p className="px-3 py-2 text-sm text-slate-500 dark:text-slate-400">Ders bulunamadı</p>
          ) : (
            <ul className="py-1">
              {subjects.map((s) => {
                const checked = selectedSet.has(s.id);
                return (
                  <li key={s.id}>
                    <label className="flex items-center gap-2 px-3 py-1.5 hover:bg-slate-50 cursor-pointer text-sm text-slate-700 dark:text-slate-200 dark:hover:bg-slate-700/50">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggle(s.id)}
                        className="accent-brand-500"
                      />
                      <span className="truncate">{s.name}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

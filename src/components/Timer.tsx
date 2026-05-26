import { formatHHMMSS } from '../lib/time';

export default function Timer({ seconds, label }: { seconds: number; label?: string }) {
  return (
    <div className="text-center">
      {label && <div className="text-sm text-slate-500 mb-2 dark:text-slate-400">{label}</div>}
      <div className="font-mono text-6xl sm:text-7xl tabular-nums font-bold text-brand-600 tracking-tight dark:text-brand-400">
        {formatHHMMSS(seconds)}
      </div>
    </div>
  );
}

interface Props {
  label: string;
  value: string;
  hint?: string;
}

export default function StatCard({ label, value, hint }: Props) {
  return (
    <div className="bg-white border border-slate-200 rounded-xl p-4 dark:bg-slate-800 dark:border-slate-700">
      <div className="text-xs text-slate-500 uppercase tracking-wide dark:text-slate-400">{label}</div>
      <div className="text-2xl font-bold text-slate-900 mt-1 tabular-nums dark:text-slate-100">{value}</div>
      {hint && <div className="text-xs text-slate-500 mt-1 dark:text-slate-400">{hint}</div>}
    </div>
  );
}

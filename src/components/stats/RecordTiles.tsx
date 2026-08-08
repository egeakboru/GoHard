import type { BestDays } from '../../lib/records';
import { formatDate, formatHours } from '../../lib/time';

interface Props {
  data: BestDays;
}

// Bir "en iyi gün" çiftini (çalışma + soru) iki kutucuk olarak gösterir.
export default function RecordTiles({ data }: Props) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Tile
        label="En çok çalışma"
        value={data.studyTime ? formatHours(data.studyTime.value) : '—'}
        sub={data.studyTime ? formatDate(data.studyTime.date) : null}
      />
      <Tile
        label="En çok soru"
        value={data.questions ? `${data.questions.value}` : '—'}
        sub={data.questions ? formatDate(data.questions.date) : null}
      />
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub: string | null }) {
  return (
    <div className="bg-slate-50 dark:bg-slate-700/40 rounded-xl px-3 py-2.5">
      <p className="text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className="text-base font-semibold tabular-nums dark:text-slate-100 mt-0.5">{value}</p>
      <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-0.5 min-h-[14px]">
        {sub ?? ''}
      </p>
    </div>
  );
}

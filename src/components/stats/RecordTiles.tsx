import type { BestDays, BestPeriods } from '../../lib/records';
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

// "7–13 Eyl 2026" ya da "Eylül 2026".
function periodLabel(start: Date, kind: 'week' | 'month'): string {
  if (kind === 'month') {
    return start.toLocaleDateString('tr-TR', { month: 'long', year: 'numeric' });
  }
  const end = new Date(start);
  end.setDate(end.getDate() + 6);
  const from = start.toLocaleDateString(
    'tr-TR',
    start.getMonth() === end.getMonth() ? { day: 'numeric' } : { day: 'numeric', month: 'short' },
  );
  const to = end.toLocaleDateString('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' });
  return `${from}–${to}`;
}

// En çok çalışılan hafta ya da ay (çalışma + soru).
export function PeriodRecordTiles({ data, kind }: { data: BestPeriods; kind: 'week' | 'month' }) {
  return (
    <div className="grid grid-cols-2 gap-2">
      <Tile
        label="En çok çalışma"
        value={data.studyTime ? formatHours(data.studyTime.value) : '—'}
        sub={data.studyTime ? periodLabel(data.studyTime.start, kind) : null}
      />
      <Tile
        label="En çok soru"
        value={data.questions ? `${data.questions.value}` : '—'}
        sub={data.questions ? periodLabel(data.questions.start, kind) : null}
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

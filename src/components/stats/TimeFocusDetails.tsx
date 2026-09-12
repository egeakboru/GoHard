import { useMemo } from 'react';
import { formatHours } from '../../lib/time';
import { countSessions, type DailyBucket } from '../../lib/stats';
import type { Session } from '../../types';

interface Props {
  buckets: DailyBucket[]; // aralıktaki tüm günler (mobil sayfalamadan bağımsız)
  sessions: Session[]; // aralık + filtre uygulanmış oturumlar
}

const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

// "Detaylı bak" (günlük çalışma süresi) altında görünen süre odaklı detaylar:
// aktif gün / oturum metrikleri + haftanın gününe göre ortalama mini grafiği.
export default function TimeFocusDetails({ buckets, sessions }: Props) {
  const m = useMemo(() => {
    const totalSec = buckets.reduce((s, b) => s + b.totalSec, 0);
    const activeDays = buckets.filter((b) => b.totalSec > 0).length;
    let best: DailyBucket | null = null;
    for (const b of buckets) {
      if (b.totalSec > 0 && (!best || b.totalSec > best.totalSec)) best = b;
    }
    let longestSession = 0;
    for (const s of sessions) {
      longestSession = Math.max(longestSession, s.durationSec || 0);
    }
    // Haftanın günü ortalamaları (Pzt=0): aralıktaki o güne düşen tüm günlerin ortalaması
    const sums = Array(7).fill(0) as number[];
    const counts = Array(7).fill(0) as number[];
    for (const b of buckets) {
      const wd = (b.date.getDay() + 6) % 7;
      sums[wd] += b.totalSec;
      counts[wd] += 1;
    }
    const weekday = sums.map((sec, i) => (counts[i] > 0 ? sec / counts[i] : 0));
    return { totalSec, activeDays, best, longestSession, weekday };
  }, [buckets, sessions]);

  const wdMax = Math.max(1, ...m.weekday);
  // Okul/dershane günü derslere bölünse de tek oturum sayılır.
  const sessionCount = countSessions(sessions);
  const fmtDay = (d: Date) => d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });

  return (
    <section className="mt-3 bg-white border border-slate-200 rounded-2xl p-5 dark:bg-slate-800 dark:border-slate-700">
      <h3 className="text-sm font-semibold text-slate-700 mb-4 dark:text-slate-200">
        Süre detayları
      </h3>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 mb-6">
        <Tile label="Aktif gün" value={`${m.activeDays}/${buckets.length}`} />
        <Tile
          label="Aktif gün ort."
          value={m.activeDays > 0 ? formatHours(m.totalSec / m.activeDays) : '—'}
        />
        <Tile label="Oturum sayısı" value={String(sessionCount)} />
        <Tile
          label="Ortalama oturum"
          value={sessionCount > 0 ? formatHours(m.totalSec / sessionCount) : '—'}
        />
        <Tile
          label="En uzun oturum"
          value={m.longestSession > 0 ? formatHours(m.longestSession) : '—'}
        />
        <Tile
          label="En iyi gün"
          value={m.best ? formatHours(m.best.totalSec) : '—'}
          sub={m.best ? fmtDay(m.best.date) : undefined}
        />
      </div>

      <p className="text-xs uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
        Haftanın gününe göre ortalama
      </p>
      <div className="flex items-end gap-2">
        {m.weekday.map((sec, i) => (
          <div
            key={WEEKDAYS[i]}
            className="flex-1 flex flex-col items-center gap-1"
            title={`${WEEKDAYS[i]}: ${sec > 0 ? formatHours(sec) : '-'}`}
          >
            <span className="text-[9px] text-slate-500 dark:text-slate-400 tabular-nums h-3 whitespace-nowrap">
              {sec > 0 ? formatHours(sec) : ''}
            </span>
            <div className="w-full h-16 flex items-end">
              <div
                className={`w-full rounded-t ${
                  sec === wdMax && sec > 0
                    ? 'bg-brand-500'
                    : sec > 0
                      ? 'bg-brand-200 dark:bg-brand-500/40'
                      : 'bg-slate-100 dark:bg-slate-700'
                }`}
                style={{ height: sec > 0 ? `${Math.max((sec / wdMax) * 100, 6)}%` : '4px' }}
              />
            </div>
            <span className="text-[10px] text-slate-500 dark:text-slate-400">{WEEKDAYS[i]}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-slate-50 dark:bg-slate-700/40 rounded-lg px-3 py-2">
      <p className="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
        {label}
      </p>
      <p className="text-sm font-semibold tabular-nums dark:text-slate-100 mt-0.5">{value}</p>
      {sub && <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">{sub}</p>}
    </div>
  );
}

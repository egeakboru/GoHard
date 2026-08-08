import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { computeRecords } from '../../lib/records';
import RecordTiles from './RecordTiles';
import type { Session } from '../../types';

interface Props {
  sessions: Session[];
}

// İstatistik sayfasında grafiklerin altında görünen "Rekorlar" özeti.
// Tüm karta tıklanınca /records sayfasına gider.
export default function RecordsCard({ sessions }: Props) {
  const summary = useMemo(() => computeRecords(sessions), [sessions]);
  const empty = !summary.allTime.studyTime && !summary.allTime.questions;

  return (
    <Link
      to="/records"
      className={
        'group block bg-white border border-slate-200 rounded-2xl p-5 dark:bg-slate-800 dark:border-slate-700 ' +
        'transition-[transform,box-shadow,border-color] duration-150 ease-out-quart ' +
        'hover:shadow-md hover:border-brand-300 active:scale-[0.99] ' +
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900 dark:hover:border-brand-500/50'
      }
    >
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-semibold dark:text-slate-100">🏆 Rekorlar</h2>
        <span className="text-sm text-brand-600 dark:text-brand-300 group-hover:underline">
          Detaylı bak →
        </span>
      </div>

      {empty ? (
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Henüz rekor yok. Çalışmaya başlayınca en iyi günlerin burada görünecek.
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Bu Hafta
            </p>
            <RecordTiles data={summary.week} />
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Bu Ay
            </p>
            <RecordTiles data={summary.month} />
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              Tüm Zamanlar
            </p>
            <RecordTiles data={summary.allTime} />
          </div>
        </div>
      )}
    </Link>
  );
}

import {
  addDays,
  addMonths,
  addWeeks,
  formatDayHeader,
  formatMonthHeader,
  formatWeekHeader,
  type CalendarView,
} from '../../lib/calendar';
import { pressable, focusRing } from '../../lib/ui';

interface Props {
  cursor: Date;
  setCursor: (d: Date) => void;
  view: CalendarView;
  setView: (v: CalendarView) => void;
  onCreate: () => void;
  onManageTemplates: () => void;
}

// Buton class'ları paylaşılan token'lardan (bkz. lib/ui.ts): tek kaynak, sıfır drift.
const OUTLINE_BTN =
  'px-2.5 py-1.5 rounded-lg border border-slate-300 text-sm text-slate-700 hover:bg-slate-100 ' +
  `${pressable} ${focusRing} ` +
  'dark:border-slate-600 dark:text-slate-200 dark:hover:bg-slate-700';

const PRIMARY_BTN =
  'bg-brand-600 hover:bg-brand-700 text-white px-3 py-1.5 rounded-lg text-sm font-medium ' +
  `${pressable} ${focusRing}`;

export default function CalendarHeader({
  cursor,
  setCursor,
  view,
  setView,
  onCreate,
  onManageTemplates,
}: Props) {
  const goPrev = () => {
    if (view === 'month') setCursor(addMonths(cursor, -1));
    else if (view === 'week') setCursor(addWeeks(cursor, -1));
    else setCursor(addDays(cursor, -1));
  };
  const goNext = () => {
    if (view === 'month') setCursor(addMonths(cursor, 1));
    else if (view === 'week') setCursor(addWeeks(cursor, 1));
    else setCursor(addDays(cursor, 1));
  };
  const goToday = () => setCursor(new Date());

  const title =
    view === 'month'
      ? formatMonthHeader(cursor)
      : view === 'week'
        ? formatWeekHeader(cursor)
        : formatDayHeader(cursor);

  return (
    <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
      <div className="flex items-center gap-2">
        <button type="button" onClick={goPrev} className={OUTLINE_BTN} aria-label="Önceki">
          ‹
        </button>
        <button type="button" onClick={goNext} className={OUTLINE_BTN} aria-label="Sonraki">
          ›
        </button>
        <button type="button" onClick={goToday} className={OUTLINE_BTN}>
          Bugün
        </button>
        <h2 className="ml-2 text-lg font-semibold dark:text-slate-100">{title}</h2>
      </div>

      <div className="flex items-center gap-2 sm:ml-auto">
        <div className="flex rounded-lg border border-slate-300 overflow-hidden dark:border-slate-600">
          {(['month', 'week', 'day'] as CalendarView[]).map((v) => {
            const isActive = view === v;
            return (
              <button
                key={v}
                type="button"
                onClick={() => setView(v)}
                aria-pressed={isActive}
                className={
                  'px-3 py-1.5 text-sm ' +
                  'transition-[transform,background-color,color] duration-150 ease-out-quart ' +
                  'active:scale-[0.98] ' +
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-500 ' +
                  (isActive
                    ? 'bg-brand-600 text-white'
                    : 'bg-white text-slate-700 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700')
                }
              >
                {v === 'month' ? 'Ay' : v === 'week' ? 'Hafta' : 'Gün'}
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={onManageTemplates}
          className={OUTLINE_BTN}
          title="Etkinlik şablonlarını düzenle"
        >
          Şablonlar
        </button>
        <button type="button" onClick={onCreate} className={PRIMARY_BTN}>
          + Yeni
        </button>
      </div>
    </div>
  );
}

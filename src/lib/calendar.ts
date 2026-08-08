import { startOfDay } from './time';

export type CalendarView = 'month' | 'week' | 'day';

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function addWeeks(d: Date, n: number): Date {
  return addDays(d, n * 7);
}

export function addMonths(d: Date, n: number): Date {
  const x = new Date(d);
  x.setMonth(x.getMonth() + n);
  return x;
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function isToday(d: Date): boolean {
  return isSameDay(d, new Date());
}

// Pazartesi=0 ... Pazar=6
function mondayIndex(d: Date): number {
  const day = d.getDay(); // 0=Pazar..6=Cumartesi
  return (day + 6) % 7;
}

// Verilen tarihin haftasının Pazartesi'sini döner.
export function startOfWeek(d: Date): Date {
  const s = startOfDay(d);
  return addDays(s, -mondayIndex(s));
}

// Bir aydaki günleri Pazartesi başlı 6×7 grid olarak döner. Önceki/sonraki ayın günleri ile doldurulur.
export function monthGrid(date: Date): Date[][] {
  const first = new Date(date.getFullYear(), date.getMonth(), 1);
  const gridStart = startOfWeek(first);
  const rows: Date[][] = [];
  for (let r = 0; r < 6; r++) {
    const row: Date[] = [];
    for (let c = 0; c < 7; c++) {
      row.push(addDays(gridStart, r * 7 + c));
    }
    rows.push(row);
  }
  return rows;
}

export function weekDays(date: Date): Date[] {
  const s = startOfWeek(date);
  return Array.from({ length: 7 }, (_, i) => addDays(s, i));
}

const MONTHS_TR = [
  'Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran',
  'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık',
];

const MONTHS_TR_SHORT = [
  'Oca', 'Şub', 'Mar', 'Nis', 'May', 'Haz',
  'Tem', 'Ağu', 'Eyl', 'Eki', 'Kas', 'Ara',
];

export const WEEKDAY_LABELS_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];

export function formatMonthHeader(d: Date): string {
  return `${MONTHS_TR[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatWeekHeader(d: Date): string {
  const start = startOfWeek(d);
  const end = addDays(start, 6);
  const sameYear = start.getFullYear() === end.getFullYear();
  const sameMonth = sameYear && start.getMonth() === end.getMonth();
  if (sameMonth) {
    return `${start.getDate()} - ${end.getDate()} ${MONTHS_TR_SHORT[start.getMonth()]} ${start.getFullYear()}`;
  }
  if (sameYear) {
    return `${start.getDate()} ${MONTHS_TR_SHORT[start.getMonth()]} - ${end.getDate()} ${MONTHS_TR_SHORT[end.getMonth()]} ${start.getFullYear()}`;
  }
  return `${start.getDate()} ${MONTHS_TR_SHORT[start.getMonth()]} ${start.getFullYear()} - ${end.getDate()} ${MONTHS_TR_SHORT[end.getMonth()]} ${end.getFullYear()}`;
}

export function formatDayHeader(d: Date): string {
  const wd = WEEKDAY_LABELS_TR[mondayIndex(d)];
  return `${wd}, ${d.getDate()} ${MONTHS_TR[d.getMonth()]} ${d.getFullYear()}`;
}

export function formatHourLabel(h: number): string {
  return `${String(h).padStart(2, '0')}:00`;
}

export function formatTimeOfDay(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

// "YYYY-MM-DDTHH:mm" string'i için
export function toLocalDateTimeInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// "YYYY-MM-DD" string'i için
export function toLocalDateInput(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

// Tarih + saat alanlarındaki string'i Date'e dönüştürür (yerel saat).
export function parseLocalDateTime(value: string): Date {
  return new Date(value);
}

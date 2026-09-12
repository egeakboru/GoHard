// Tarih yardımcıları. Tümü yerel saat diliminde çalışır — uygulamanın
// `src/lib/time.ts` ve `src/lib/calendar.ts` dosyalarıyla aynı davranış.

export const MS_PER_DAY = 86_400_000;

export function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function endOfDay(d) {
  const x = new Date(d);
  x.setHours(23, 59, 59, 999);
  return x;
}

/** YYYY-MM-DD (yerel gün). */
export function dateKey(d) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate(),
  ).padStart(2, '0')}`;
}

/** Verilen tarihin haftasının Pazartesi'si. */
export function startOfWeek(d) {
  const x = startOfDay(d);
  const mondayIndex = (x.getDay() + 6) % 7; // Pazartesi=0 .. Pazar=6
  x.setDate(x.getDate() - mondayIndex);
  return x;
}

export function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/**
 * Kullanıcı/model girdisini tarihe çevirir. Kabul edilenler:
 *   "2026-08-12"  → o gün
 *   "today" / "bugun" / "bugün", "tomorrow" / "yarın"
 *   "-7d" / "3w" / "2m"    → bugünden geriye (işaretsiz de geriye sayılır)
 *   "+14d" / "+1m"         → bugünden ileri (takvim planları için)
 *   "week" / "hafta"       → bu haftanın Pazartesi'si
 *   "month" / "ay"         → bu ayın 1'i
 * Birimler: d/g gün, w/h hafta, m/a ay.
 * `end: true` verilirse günün sonuna (23:59:59.999) yuvarlar.
 */
export function parseDay(input, { end = false, fallback = null } = {}) {
  if (input == null || input === '') return fallback;
  const s = String(input).trim().toLocaleLowerCase('tr');
  const now = new Date();
  let d;

  if (s === 'today' || s === 'bugun' || s === 'bugün') {
    d = now;
  } else if (s === 'yesterday' || s === 'dun' || s === 'dün') {
    d = addDays(now, -1);
  } else if (s === 'tomorrow' || s === 'yarin' || s === 'yarın') {
    d = addDays(now, 1);
  } else if (s === 'week' || s === 'hafta') {
    d = startOfWeek(now);
  } else if (s === 'month' || s === 'ay') {
    d = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (/^[+-]?\d+[dwmgha]$/.test(s)) {
    // İşaretsiz girdi geriye sayılır ("7d" = 7 gün önce); ileri gitmek için "+7d".
    const magnitude = Math.abs(parseInt(s, 10));
    const delta = s.startsWith('+') ? magnitude : -magnitude;
    const unit = s.slice(-1);
    if (unit === 'd' || unit === 'g') d = addDays(now, delta);
    else if (unit === 'w' || unit === 'h') d = addDays(now, delta * 7);
    else d = new Date(now.getFullYear(), now.getMonth() + delta, now.getDate());
  } else if (/^\d{4}-\d{2}-\d{2}$/.test(s)) {
    d = new Date(`${s}T12:00:00`);
  } else {
    throw new Error(
      `Tarih anlaşılamadı: "${input}". Beklenen: YYYY-MM-DD, today, tomorrow, -7d, +3d, -2w, week, month`,
    );
  }
  return end ? endOfDay(d) : startOfDay(d);
}

/** "HH:MM" (ya da "HH.MM") saatini çözer. */
export function parseClock(input) {
  const match = /^(\d{1,2})[:.](\d{2})$/.exec(String(input ?? '').trim());
  const h = match ? Number(match[1]) : NaN;
  const m = match ? Number(match[2]) : NaN;
  if (!match || h > 23 || m > 59) {
    throw new Error(`Saat anlaşılamadı: "${input}". Beklenen: HH:MM (ör. 16:30)`);
  }
  return { h, m };
}

const DAY_NAMES = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];

export function fmtDate(d) {
  if (!d) return '—';
  return `${dateKey(d)} ${DAY_NAMES[d.getDay()]}`;
}

export function fmtTime(d) {
  if (!d) return '—';
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function fmtDateTime(d) {
  if (!d) return '—';
  return `${fmtDate(d)} ${fmtTime(d)}`;
}

/** Saniyeyi "3sa 12dk" biçiminde yazar (src/lib/time.ts formatHours ile aynı). */
export function fmtHours(totalSec) {
  const sec = Math.max(0, Math.floor(totalSec));
  if (sec === 0) return '0dk';
  const totalMin = Math.round(sec / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0 && m > 0) return `${h}sa ${m}dk`;
  if (h > 0) return `${h}sa`;
  return `${m}dk`;
}

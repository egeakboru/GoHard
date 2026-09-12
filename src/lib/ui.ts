// Paylaşılan UI sınıf token'ları.
// Emil Kowalski (hareket) + impeccable (tutarlılık) + taste (anti-slop) sentezi.
//
// Amaç: sayfalara tek tek kopyalanan uzun className string'lerindeki sürüklenmeyi
// (drift) kökten gidermek. Buton/odak/hareket dili burada tek kaynaktan tanımlanır;
// yeni bir interaktif öğe eklerken bunları kullan, sıfırdan string yazma.

// Klavye odak halkası (marka tonu). Buton ve linklerde kullanılır.
// focus-visible: sadece klavye odağında görünür, fare tıklamasında değil.
export const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ' +
  'focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900';

// Nötr/ikincil öğeler için odak halkası (slate tonu).
export const focusRingNeutral =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 ' +
  'focus-visible:ring-offset-2 dark:focus-visible:ring-slate-500 dark:focus-visible:ring-offset-slate-900';

// Basış geri bildirimi + güçlü ease-out (Emil): tıklanabilir her öğe buna sahip olmalı.
// transform + renk geçişlerini hedefler; layout property'lerini animasyonlamaz.
export const pressable =
  'transition-[transform,background-color,color] duration-150 ease-out-quart active:scale-[0.98]';

// Form input / select / textarea tabanı.
// Tek bir koyu-mod zemini (slate-700) → kart (slate-800) ve sayfa (slate-900)
// üzerinde alan olarak okunur. Odak: marka kenarı + halka.
export const inputBase =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900 ' +
  'transition-[border-color,box-shadow] duration-150 ease-out-quart ' +
  'focus:outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500 ' +
  'disabled:cursor-not-allowed disabled:opacity-60 ' +
  'dark:bg-slate-700 dark:border-slate-600 dark:text-slate-100 dark:placeholder:text-slate-400';

// --- Paylaşılan bileşen token'ları ---
// Önce Deneme sayfasında (components/exams/examUi.ts) doğmuşlardı; Spor & Hobi
// aynı dili kullandığı için buraya taşındı. examUi bunları yeniden dışa verir,
// böylece deneme tarafındaki import'lar aynen çalışır.

export const PRIMARY_BTN =
  `bg-brand-600 hover:bg-brand-700 disabled:opacity-60 disabled:hover:bg-brand-600 ` +
  `text-white px-4 py-2 rounded-lg text-sm font-medium ${pressable} ${focusRing} ` +
  'dark:focus-visible:ring-offset-slate-800';

export const GHOST_BTN =
  `px-4 py-2 rounded-lg text-sm text-slate-700 hover:bg-slate-100 ${pressable} ${focusRing} ` +
  'dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:ring-offset-slate-800';

export const DANGER_BTN =
  `px-3 py-2 rounded-lg text-sm font-medium text-red-600 hover:bg-red-50 ${pressable} ${focusRing} ` +
  'dark:text-red-400 dark:hover:bg-red-500/10 dark:focus-visible:ring-offset-slate-800';

export const SEGMENT_ACTIVE =
  `flex-1 py-2 rounded-lg border text-sm font-medium ${pressable} ${focusRing} ` +
  'bg-brand-600 text-white border-brand-600 dark:focus-visible:ring-offset-slate-800';

export const SEGMENT_INACTIVE =
  `flex-1 py-2 rounded-lg border text-sm font-medium ${pressable} ${focusRing} ` +
  'bg-white text-slate-700 border-slate-300 hover:bg-slate-50 ' +
  'dark:bg-slate-700 dark:text-slate-200 dark:border-slate-600 dark:hover:bg-slate-600 ' +
  'dark:focus-visible:ring-offset-slate-800';

export const CHIP =
  `px-3 py-1.5 rounded-lg border text-sm font-medium ${pressable} ${focusRing} ` +
  'border-slate-300 text-slate-600 hover:bg-slate-50 ' +
  'dark:border-slate-600 dark:text-slate-300 dark:hover:bg-slate-700';

export const CARD =
  'bg-white border border-slate-200 rounded-2xl dark:bg-slate-800 dark:border-slate-700';

export const CLOSE_BTN =
  `text-slate-500 hover:text-slate-700 transition-colors duration-150 rounded ${focusRing} ` +
  'dark:text-slate-400 dark:hover:text-slate-200 dark:focus-visible:ring-offset-slate-800';

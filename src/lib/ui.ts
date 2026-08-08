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

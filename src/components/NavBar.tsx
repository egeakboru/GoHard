import { useEffect, useState } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { useActiveWorkout } from '../hooks/useActiveWorkout';
import ThemeToggle from './ThemeToggle';
import { pressable, focusRing, focusRingNeutral } from '../lib/ui';

const linkBase = `px-3 py-2 rounded-lg text-sm font-medium ${pressable} ${focusRing}`;
const linkInactive =
  'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700';
const linkActive =
  'bg-brand-50 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300';

// Sekmeler tek yerden tanımlı: hem geniş ekrandaki satır hem mobil menü
// aynı listeyi çizer, biri eklenince diğeri unutulmaz.
// İstatistik YKS27 sayfasının içinde, Geçmiş de Yönet'in sekmesi: ayrı sekmeleri yok.
const LINKS: { to: string; label: string; end?: boolean }[] = [
  { to: '/', label: 'YKS27', end: true },
  { to: '/calendar', label: 'Takvim' },
  { to: '/sports', label: 'Spor' },
  { to: '/hobbies', label: 'Hobi' },
  { to: '/exams', label: 'Deneme' },
  { to: '/manage', label: 'Yönet' },
];

export default function NavBar() {
  const { user, signOutUser } = useAuth();
  const { active: activeWorkout } = useActiveWorkout();
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  // Sayfa değişince menü kapanır (mobilde bir bağlantıya basıp açık kalması
  // en sinir bozucu davranış olurdu).
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // Devam eden antrenman başka sayfadayken unutulmasın: "Spor" yanında nokta.
  const labelOf = (link: (typeof LINKS)[number]) => (
    <>
      {link.label}
      {link.to === '/sports' && activeWorkout && (
        <span
          className="ml-1.5 inline-block w-2 h-2 rounded-full bg-emerald-500 align-middle motion-safe:animate-pulse"
          aria-label="Devam eden antrenman var"
        />
      )}
    </>
  );

  return (
    <>
      {/* Menü açıkken sayfanın geri kalanı hafifçe kararır; dokununca kapanır.
          Başlığın altında (z-10) durur, başlığın kendisini karartmaz. */}
      {user && (
        <div
          aria-hidden="true"
          onClick={() => setOpen(false)}
          className={`lg:hidden fixed inset-0 z-10 bg-slate-900/20 transition-opacity duration-200 ease-out-quart ${
            open ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        />
      )}

      <header className="bg-white border-b border-slate-200 sticky top-0 z-20 dark:bg-slate-800 dark:border-slate-700">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-2">
          <div className="font-bold text-brand-600 mr-2 dark:text-brand-400">GoHard</div>

          {/* Geniş ekran: sekmeler satır hâlinde. */}
          <nav className="hidden lg:flex gap-1 flex-1 flex-wrap">
            {LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
              >
                {labelOf(link)}
              </NavLink>
            ))}
          </nav>

          <div className="flex-1 lg:hidden" />

          <ThemeToggle />

          {user && (
            <>
              <div className="hidden lg:flex items-center gap-3">
                <span className="text-sm text-slate-500 dark:text-slate-400">{user.email}</span>
                <button
                  onClick={signOutUser}
                  className={`text-sm text-slate-600 hover:text-slate-900 px-3 py-2 rounded-lg hover:bg-slate-100 ${pressable} ${focusRingNeutral} dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-700`}
                >
                  Çıkış
                </button>
              </div>

              {/* Dar ekran: her şey tek düğmenin arkasında. */}
              <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-controls="mobil-menu"
                aria-label={open ? 'Menüyü kapat' : 'Menüyü aç'}
                className={`lg:hidden relative w-10 h-10 grid place-items-center rounded-lg text-slate-600 hover:bg-slate-100 ${pressable} ${focusRingNeutral} dark:text-slate-300 dark:hover:bg-slate-700`}
              >
                {/* Üç çizgi → çarpı. Çubuklar yerinde durur, sadece transform
                    değişir: `top` animasyonlansaydı önce zıplar sonra dönerdi. */}
                <span className="relative block w-5 h-4" aria-hidden="true">
                  <span
                    className={`absolute left-0 top-0 w-5 h-0.5 rounded bg-current transition-transform duration-200 ease-out-quart ${
                      open ? 'translate-y-[7px] rotate-45' : ''
                    }`}
                  />
                  <span
                    className={`absolute left-0 top-[7px] w-5 h-0.5 rounded bg-current transition-opacity duration-150 ${
                      open ? 'opacity-0' : 'opacity-100'
                    }`}
                  />
                  <span
                    className={`absolute left-0 top-[14px] w-5 h-0.5 rounded bg-current transition-transform duration-200 ease-out-quart ${
                      open ? '-translate-y-[7px] -rotate-45' : ''
                    }`}
                  />
                </span>
                {activeWorkout && !open && (
                  <span
                    className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-emerald-500"
                    aria-hidden="true"
                  />
                )}
              </button>
            </>
          )}
        </div>

        {/* Açılır menü sayfanın ÜSTÜNE biner (absolute), akışa girmez — açılınca
            alttaki içerik yerinden oynamaz. */}
        {user && (
          <div
            id="mobil-menu"
            aria-hidden={!open}
            className={`lg:hidden absolute inset-x-0 top-full bg-white border-b border-slate-200 shadow-lg origin-top transition-[opacity,transform] duration-200 ease-out-quart dark:bg-slate-800 dark:border-slate-700 dark:shadow-black/30 ${
              open ? 'opacity-100 translate-y-0' : 'opacity-0 -translate-y-2 pointer-events-none'
            }`}
          >
            <nav className="max-w-5xl mx-auto px-4 py-3 flex flex-col gap-1 max-h-[calc(100dvh-4.5rem)] overflow-y-auto">
              {LINKS.map((link) => (
                <NavLink
                  key={link.to}
                  to={link.to}
                  end={link.end}
                  tabIndex={open ? 0 : -1}
                  className={({ isActive }) =>
                    `${linkBase} ${isActive ? linkActive : linkInactive}`
                  }
                >
                  {labelOf(link)}
                </NavLink>
              ))}

              <div className="mt-2 pt-2 border-t border-slate-200 flex items-center justify-between gap-3 dark:border-slate-700">
                <span className="text-sm text-slate-500 truncate dark:text-slate-400">
                  {user.email}
                </span>
                <button
                  onClick={signOutUser}
                  tabIndex={open ? 0 : -1}
                  className={`text-sm text-slate-600 hover:text-slate-900 px-3 py-2 rounded-lg hover:bg-slate-100 shrink-0 ${pressable} ${focusRingNeutral} dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-700`}
                >
                  Çıkış
                </button>
              </div>
            </nav>
          </div>
        )}
      </header>
    </>
  );
}

import { NavLink } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import ThemeToggle from './ThemeToggle';
import { pressable, focusRing, focusRingNeutral } from '../lib/ui';

const linkBase = `px-3 py-2 rounded-lg text-sm font-medium ${pressable} ${focusRing}`;
const linkInactive =
  'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-700';
const linkActive =
  'bg-brand-50 text-brand-700 dark:bg-brand-500/20 dark:text-brand-300';

export default function NavBar() {
  const { user, signOutUser } = useAuth();

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-10 dark:bg-slate-800 dark:border-slate-700">
      <div className="max-w-5xl mx-auto px-4 py-3 flex items-center gap-2">
        <div className="font-bold text-brand-600 mr-2 dark:text-brand-400">GoHard</div>
        <nav className="flex gap-1 flex-1 flex-wrap">
          <NavLink
            to="/"
            end
            className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
          >
            Ana Sayfa
          </NavLink>
          <NavLink
            to="/calendar"
            className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
          >
            Takvim
          </NavLink>
          <NavLink
            to="/history"
            className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
          >
            Geçmiş
          </NavLink>
          <NavLink
            to="/stats"
            className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
          >
            İstatistik
          </NavLink>
          <NavLink
            to="/manage"
            className={({ isActive }) => `${linkBase} ${isActive ? linkActive : linkInactive}`}
          >
            Yönet
          </NavLink>
        </nav>
        <ThemeToggle />
        {user && (
          <div className="flex items-center gap-3">
            <span className="text-sm text-slate-500 hidden sm:inline dark:text-slate-400">
              {user.email}
            </span>
            <button
              onClick={signOutUser}
              className={`text-sm text-slate-600 hover:text-slate-900 px-3 py-2 rounded-lg hover:bg-slate-100 ${pressable} ${focusRingNeutral} dark:text-slate-300 dark:hover:text-white dark:hover:bg-slate-700`}
            >
              Çıkış
            </button>
          </div>
        )}
      </div>
    </header>
  );
}

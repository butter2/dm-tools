import { NavLink } from 'react-router';
import {
  BookOpen,
  Layers,
  ScrollText,
  Settings,
  X,
} from 'lucide-react';
import { useUiStore } from '../../store/useUiStore';

const NAV_ITEMS = [
  { to: '/', label: 'Kampaně & Oneshots', icon: ScrollText, end: true },
  { to: '/cards', label: 'Karty & Pravidla', icon: Layers, end: false },
];

export function NavDrawer() {
  const navOpen = useUiStore((s) => s.navOpen);
  const setNavOpen = useUiStore((s) => s.setNavOpen);
  const setSettingsOpen = useUiStore((s) => s.setSettingsOpen);

  if (!navOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div
        onClick={() => setNavOpen(false)}
        className="fixed inset-0 bg-stone-950/50 backdrop-blur-[1px]"
      />

      {/* Drawer panel */}
      <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-stone-200 bg-white shadow-xl dark:border-stone-800 dark:bg-stone-900">
        <div className="flex h-14 items-center justify-between border-b border-stone-200 px-4 dark:border-stone-800">
          <div className="flex items-center gap-2 font-bold text-stone-900 dark:text-stone-100">
            <BookOpen className="h-5 w-5 text-amber-600 dark:text-amber-500" />
            <span>DM Tools</span>
          </div>
          <button
            type="button"
            onClick={() => setNavOpen(false)}
            aria-label="Zavřít navigaci"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-stone-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setNavOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-amber-50 text-amber-900 dark:bg-amber-900/30 dark:text-amber-200'
                    : 'text-stone-700 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </NavLink>
          ))}

          <button
            type="button"
            onClick={() => {
              setNavOpen(false);
              setSettingsOpen(true);
            }}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-left text-sm font-medium text-stone-700 transition hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <Settings className="h-4 w-4 shrink-0" />
            <span>Nastavení</span>
          </button>
        </nav>

        <div className="border-t border-stone-200 p-4 text-xs text-stone-500 dark:border-stone-800 dark:text-stone-400">
          DM Tools · D&amp;D 5e (2014) · Offline PWA
        </div>
      </aside>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  BookOpen,
  Menu,
  Search,
  Shield,
  SunMedium,
  ChevronRight,
  WifiOff,
} from 'lucide-react';
import { db } from '../../db/database';
import { useUiStore } from '../../store/useUiStore';
import { getRouteNavState } from '../../utils/navigation';

export function TopActionBar() {
  const location = useLocation();
  const { pathname } = location;
  const navState = getRouteNavState(location.state);
  const fromPath = navState.from?.pathname ?? '';
  const toggleNav = useUiStore((s) => s.toggleNav);
  const setSearchOpen = useUiStore((s) => s.setSearchOpen);
  const setDmScreenOpen = useUiStore((s) => s.setDmScreenOpen);
  const wakeLockActive = useUiStore((s) => s.wakeLockActive);
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false,
  );

  useEffect(() => {
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  // Extrakce ID pro kontextové breadcrumbs (u karet respektuje odkud uživatel přišel)
  const campaignMatch = pathname.match(/^\/campaigns\/([^/]+)/);
  const sessionMatch = pathname.match(/^\/sessions\/([^/]+)/);
  const cardMatch = pathname.match(/^\/cards\/([^/]+)/);
  const isCardRoute = pathname.startsWith('/cards');
  const isSessionEdit = pathname.endsWith('/edit') && Boolean(sessionMatch);
  const isCardEdit = pathname.endsWith('/edit') && Boolean(cardMatch);
  const isNewCard = pathname === '/cards/new';

  const fromSessionMatch = isCardRoute
    ? fromPath.match(/^\/sessions\/([^/]+)/)
    : null;
  const fromCampaignMatch = isCardRoute
    ? fromPath.match(/^\/campaigns\/([^/]+)/)
    : null;
  const cameFromGlobalCards =
    isCardRoute && (fromPath === '/cards' || fromPath.startsWith('/cards/'));

  const effectiveSessionId = sessionMatch?.[1] ?? fromSessionMatch?.[1];
  const activeSession = useLiveQuery(
    () => (effectiveSessionId ? db.sessions.get(effectiveSessionId) : undefined),
    [effectiveSessionId],
  );

  const activeCard = useLiveQuery(
    () =>
      cardMatch && cardMatch[1] !== 'new'
        ? db.cards.get(cardMatch[1])
        : undefined,
    [cardMatch?.[1]],
  );

  const activeCampaignId = cameFromGlobalCards
    ? undefined
    : campaignMatch?.[1] ??
      fromCampaignMatch?.[1] ??
      activeSession?.campaignId ??
      activeCard?.campaignId ??
      undefined;
  const activeCampaign = useLiveQuery(
    () => (activeCampaignId ? db.campaigns.get(activeCampaignId) : undefined),
    [activeCampaignId],
  );

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2 border-b border-stone-200 bg-white/95 px-3 backdrop-blur dark:border-stone-800 dark:bg-stone-900/95 sm:px-4">
      {/* Levá část: Navigace + Breadcrumbs */}
      <div className="flex min-w-0 items-center gap-2">
        <button
          type="button"
          onClick={toggleNav}
          aria-label="Otevřít navigaci"
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-stone-700 transition hover:bg-stone-100 active:bg-stone-200 dark:text-stone-300 dark:hover:bg-stone-800"
        >
          <Menu className="h-5 w-5" />
        </button>

        <nav
          aria-label="Drobečková navigace"
          className="flex min-w-0 items-center gap-1 text-sm"
        >
          <Link
            to="/"
            className="flex shrink-0 items-center gap-1.5 font-semibold text-stone-900 hover:text-amber-700 dark:text-stone-100 dark:hover:text-amber-400"
          >
            <BookOpen className="h-4 w-4 text-amber-600 dark:text-amber-500" />
            <span className="hidden sm:inline">DM Tools</span>
          </Link>

          {activeCampaign && (
            <>
              <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" />
              <Link
                to={`/campaigns/${activeCampaign.id}`}
                className="truncate font-medium text-stone-700 hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-400"
              >
                {activeCampaign.name}
              </Link>
            </>
          )}

          {activeSession && (
            <>
              <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" />
              {isCardRoute ? (
                <Link
                  to={fromPath || `/sessions/${activeSession.id}`}
                  className="truncate font-medium text-stone-700 hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-400"
                >
                  {activeSession.title}
                </Link>
              ) : (
                <span className="truncate font-medium text-stone-900 dark:text-stone-100">
                  {activeSession.title}
                  {isSessionEdit && (
                    <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                      Editace
                    </span>
                  )}
                </span>
              )}
            </>
          )}

          {pathname.startsWith('/cards') && !activeCampaign && !activeSession && (
            <>
              <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" />
              <Link
                to="/cards"
                className="truncate font-medium text-stone-700 hover:text-amber-700 dark:text-stone-300 dark:hover:text-amber-400"
              >
                Karty &amp; Pravidla
              </Link>
            </>
          )}

          {isNewCard && (
            <>
              <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" />
              <span className="truncate font-medium text-stone-900 dark:text-stone-100">
                Nová karta
              </span>
            </>
          )}

          {activeCard && (
            <>
              <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" />
              <span className="truncate font-medium text-stone-900 dark:text-stone-100">
                {activeCard.title}
                {isCardEdit && (
                  <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                    Editace
                  </span>
                )}
              </span>
            </>
          )}

          {pathname === '/settings' && (
            <>
              <ChevronRight className="h-4 w-4 shrink-0 text-stone-400" />
              <span className="truncate font-medium text-stone-900 dark:text-stone-100">
                Nastavení
              </span>
            </>
          )}
        </nav>
      </div>

      {/* Pravá část: Quick Actions */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {isOffline && (
          <span
            title="Aplikace běží plně offline z lokální databáze"
            className="flex h-8 items-center gap-1 rounded-full bg-stone-200/80 px-2.5 text-xs font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300"
          >
            <WifiOff className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Offline</span>
          </span>
        )}

        {wakeLockActive && (
          <span
            title="Displej zůstává zapnutý (Screen Wake Lock)"
            className="flex h-8 items-center gap-1 rounded-full bg-amber-100/80 px-2.5 text-xs font-medium text-amber-800 dark:bg-amber-900/30 dark:text-amber-300"
          >
            <SunMedium className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Displej aktivní</span>
          </span>
        )}

        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          className="flex h-10 items-center gap-2 rounded-lg border border-stone-200 bg-stone-50 px-3 text-sm text-stone-600 transition hover:border-stone-300 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800/80 dark:text-stone-300 dark:hover:border-stone-600 dark:hover:bg-stone-800"
        >
          <Search className="h-4 w-4" />
          <span className="hidden sm:inline">Hledat…</span>
          <kbd className="hidden rounded border border-stone-300 bg-white px-1.5 py-0.5 text-[11px] font-medium text-stone-500 dark:border-stone-600 dark:bg-stone-900 dark:text-stone-400 md:inline">
            Ctrl+K
          </kbd>
        </button>

        <button
          type="button"
          onClick={() => setDmScreenOpen(true)}
          className="flex h-10 items-center gap-1.5 rounded-lg bg-amber-600 px-3 text-sm font-medium text-white shadow-xs transition hover:bg-amber-700 active:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-500"
        >
          <Shield className="h-4 w-4" />
          <span className="hidden sm:inline">DM Screen</span>
        </button>
      </div>
    </header>
  );
}

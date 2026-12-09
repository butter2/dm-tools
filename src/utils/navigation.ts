import type { NavigateFunction } from 'react-router';

export interface ReturnOrigin {
  pathname: string;
  label: string;
  /** True, pokud stránka v history.back() odpovídá tomuto původu */
  canGoBack?: boolean;
}

export interface RouteNavState {
  from?: ReturnOrigin;
  /** Původ, který si zachová detail karty po uložení z editoru */
  returnAfterSave?: ReturnOrigin;
}

function isReturnOrigin(value: unknown): value is ReturnOrigin {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as ReturnOrigin).pathname === 'string' &&
    typeof (value as ReturnOrigin).label === 'string'
  );
}

export function getRouteNavState(state: unknown): RouteNavState {
  if (typeof state !== 'object' || state === null) return {};
  const raw = state as Record<string, unknown>;
  return {
    from: isReturnOrigin(raw.from) ? raw.from : undefined,
    returnAfterSave: isReturnOrigin(raw.returnAfterSave)
      ? raw.returnAfterSave
      : undefined,
  };
}

export function canUseHistoryBack(): boolean {
  if (typeof window === 'undefined') return false;
  const idx = (window.history.state as { idx?: unknown } | null)?.idx;
  return typeof idx === 'number' && idx > 0;
}

/**
 * Vrátí uživatele na předchozí stránku v historii prohlížeče (zachová i vnořený
 * zásobník historie a scroll), nebo přejde na záložní URL při přímém otevření.
 */
export function goBackOrFallback(
  navigate: NavigateFunction,
  from: ReturnOrigin | undefined,
  fallbackUrl: string,
): void {
  if (from?.canGoBack && canUseHistoryBack()) {
    navigate(-1);
    return;
  }
  navigate(from?.pathname ?? fallbackUrl);
}

/**
 * Odvodí srozumitelný popisek pro návrat zpět z libovolné aktuální URL
 * (používá se např. při otevření karty z Ctrl+K nebo DM Screenu).
 */
export function inferOriginFromPathname(pathname: string): ReturnOrigin {
  if (pathname === '/' || pathname === '') {
    return { pathname: '/', label: 'Zpět na kampaně', canGoBack: true };
  }
  if (pathname === '/cards') {
    return { pathname: '/cards', label: 'Zpět na seznam karet', canGoBack: true };
  }
  if (pathname === '/settings') {
    return { pathname: '/settings', label: 'Zpět do nastavení', canGoBack: true };
  }
  if (/^\/campaigns\/[^/]+$/.test(pathname)) {
    return { pathname, label: 'Zpět do kampaně', canGoBack: true };
  }
  if (/^\/sessions\/[^/]+\/edit$/.test(pathname)) {
    return { pathname, label: 'Zpět do editoru session', canGoBack: true };
  }
  if (/^\/sessions\/[^/]+$/.test(pathname)) {
    return { pathname, label: 'Zpět na session', canGoBack: true };
  }
  if (/^\/cards\/[^/]+$/.test(pathname)) {
    return { pathname, label: 'Zpět na předchozí kartu', canGoBack: true };
  }
  return { pathname, label: 'Zpět', canGoBack: true };
}

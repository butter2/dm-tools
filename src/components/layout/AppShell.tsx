import { useEffect, useState } from 'react';
import { Outlet, useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Search, Shield, X, ScrollText, FileText } from 'lucide-react';
import { db } from '../../db/database';
import { useThemeSync } from '../../hooks/useThemeSync';
import { useWakeLock } from '../../hooks/useWakeLock';
import { useUiStore } from '../../store/useUiStore';
import { useTableStore } from '../../store/useTableStore';
import {
  CARD_TYPE_META,
  normalizeSearchText,
} from '../cards/cardMeta';
import { CardTypeIcon } from '../cards/CardTypeIcon';
import { TopActionBar } from './TopActionBar';
import { NavDrawer } from './NavDrawer';

function QuickSearchPlaceholderModal() {
  const searchOpen = useUiStore((s) => s.searchOpen);
  const setSearchOpen = useUiStore((s) => s.setSearchOpen);
  const activeSessionId = useTableStore((s) => s.activeSessionId);
  const openCardOnTable = useTableStore((s) => s.openCard);
  const [query, setQuery] = useState('');
  const navigate = useNavigate();

  const normalized = normalizeSearchText(query.trim());

  const results = useLiveQuery(async () => {
    if (!searchOpen) return { campaigns: [], sessions: [], cards: [] };
    const [campaigns, sessions, cards] = await Promise.all([
      db.campaigns.orderBy('updatedAt').reverse().toArray(),
      db.sessions.orderBy('updatedAt').reverse().toArray(),
      db.cards.orderBy('updatedAt').reverse().toArray(),
    ]);

    if (!normalized) {
      return {
        campaigns: campaigns.slice(0, 4),
        sessions: sessions.slice(0, 4),
        cards: cards.slice(0, 6),
      };
    }

    return {
      campaigns: campaigns
        .filter(
          (c) =>
            normalizeSearchText(c.name).includes(normalized) ||
            (c.description &&
              normalizeSearchText(c.description).includes(normalized)),
        )
        .slice(0, 5),
      sessions: sessions
        .filter(
          (s) =>
            normalizeSearchText(s.title).includes(normalized) ||
            normalizeSearchText(s.plainText).includes(normalized) ||
            (s.summary && normalizeSearchText(s.summary).includes(normalized)),
        )
        .slice(0, 6),
      cards: cards
        .filter(
          (card) =>
            normalizeSearchText(card.title).includes(normalized) ||
            card.aliases.some((a) =>
              normalizeSearchText(a).includes(normalized),
            ) ||
            normalizeSearchText(card.plainText).includes(normalized),
        )
        .slice(0, 10),
    };
  }, [searchOpen, normalized]);

  useEffect(() => {
    if (!searchOpen) setQuery('');
  }, [searchOpen]);

  if (!searchOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-16 sm:pt-24">
      <div
        onClick={() => setSearchOpen(false)}
        className="fixed inset-0 bg-stone-950/50 backdrop-blur-[1px]"
      />
      <div className="relative z-10 w-full max-w-xl overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-stone-700 dark:bg-stone-900">
        <div className="flex items-center gap-3 border-b border-stone-200 px-4 py-3 dark:border-stone-800">
          <Search className="h-5 w-5 text-stone-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Hledat karty, pravidla, kampaně i texty sessions…"
            className="w-full bg-transparent text-sm text-stone-900 outline-none placeholder:text-stone-400 dark:text-stone-100"
          />
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-3 space-y-4">
          {results && results.cards.length > 0 && (
            <div>
              <div className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-stone-400">
                Karty &amp; Pravidla
              </div>
              <div className="space-y-1">
                {results.cards.map((card) => {
                  const meta = CARD_TYPE_META[card.type];
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        if (activeSessionId) {
                          openCardOnTable(card.id);
                        } else {
                          navigate(`/cards/${card.id}`);
                        }
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${meta.badgeClass}`}
                      >
                        <CardTypeIcon type={card.type} className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate font-medium">{card.title}</span>
                      {card.aliases.length > 0 && (
                        <span className="truncate text-xs text-stone-400">
                          ({card.aliases[0]})
                        </span>
                      )}
                      <span className="ml-auto shrink-0 text-xs text-stone-400">
                        {meta.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {results && results.campaigns.length > 0 && (
            <div>
              <div className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-stone-400">
                Kampaně &amp; Oneshots
              </div>
              <div className="space-y-1">
                {results.campaigns.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate(`/campaigns/${c.id}`);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-stone-100 dark:hover:bg-stone-800"
                  >
                    <ScrollText className="h-4 w-4 shrink-0 text-amber-600" />
                    <span className="font-medium">{c.name}</span>
                    <span className="ml-auto text-xs text-stone-400">
                      {c.ruleset}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results && results.sessions.length > 0 && (
            <div>
              <div className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-stone-400">
                Sessions
              </div>
              <div className="space-y-1">
                {results.sessions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      navigate(`/sessions/${s.id}`);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-stone-100 dark:hover:bg-stone-800"
                  >
                    <FileText className="h-4 w-4 shrink-0 text-stone-500" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate font-medium">{s.title}</div>
                      {s.summary && (
                        <div className="truncate text-xs text-stone-500 dark:text-stone-400">
                          {s.summary}
                        </div>
                      )}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {results &&
            results.cards.length === 0 &&
            results.campaigns.length === 0 &&
            results.sessions.length === 0 && (
              <div className="py-8 text-center text-sm text-stone-500 dark:text-stone-400">
                Nic nenalezeno.
              </div>
            )}
        </div>
      </div>
    </div>
  );
}

function DmScreenPlaceholderOverlay() {
  const dmScreenOpen = useUiStore((s) => s.dmScreenOpen);
  const setDmScreenOpen = useUiStore((s) => s.setDmScreenOpen);

  if (!dmScreenOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={() => setDmScreenOpen(false)}
        className="fixed inset-0 bg-stone-950/60 backdrop-blur-[1px]"
      />
      <div className="relative z-10 w-full max-w-2xl rounded-2xl border border-stone-200 bg-white p-6 shadow-2xl dark:border-stone-700 dark:bg-stone-900">
        <div className="flex items-center justify-between border-b border-stone-200 pb-4 dark:border-stone-800">
          <div className="flex items-center gap-2.5">
            <Shield className="h-5 w-5 text-amber-600" />
            <h2 className="text-lg font-bold">DM Screen</h2>
          </div>
          <button
            type="button"
            onClick={() => setDmScreenOpen(false)}
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="py-8 text-center">
          <p className="text-sm text-stone-600 dark:text-stone-300">
            Tady bude tvoje nástěnka připnutých pravidel a rychlých tabulek
            (Cover, Conditions, Typical DC, ceny…).
          </p>
          <p className="mt-2 text-xs text-stone-400">
            Plné napojení na SRD 2014 a vlastní piny doděláme v Milníku 5.
          </p>
        </div>
      </div>
    </div>
  );
}

export function AppShell() {
  useThemeSync();
  useWakeLock();

  const setSearchOpen = useUiStore((s) => s.setSearchOpen);
  const setDmScreenOpen = useUiStore((s) => s.setDmScreenOpen);
  const setNavOpen = useUiStore((s) => s.setNavOpen);

  // Globální klávesové zkratky (Ctrl+K pro hledání, Escape pro zavření overlayů)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === 'Escape') {
        setSearchOpen(false);
        setDmScreenOpen(false);
        setNavOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setSearchOpen, setDmScreenOpen, setNavOpen]);

  return (
    <div className="flex min-h-screen flex-col">
      <TopActionBar />
      <NavDrawer />
      <main className="flex-1">
        <Outlet />
      </main>
      <QuickSearchPlaceholderModal />
      <DmScreenPlaceholderOverlay />
    </div>
  );
}

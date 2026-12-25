import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Eye, FileText, ScrollText, Search, X } from 'lucide-react';
import { db } from '../../db/database';
import { useUiStore } from '../../store/useUiStore';
import { useTableStore } from '../../store/useTableStore';
import type { Session } from '../../types/models';
import { inferOriginFromPathname } from '../../utils/navigation';
import {
  CARD_TYPE_META,
  NOTE_SUBTYPE_META,
  getNoteSubtype,
  hasRoleplayContent,
  hasStatBlock,
  normalizeSearchText,
} from '../cards/cardMeta';
import { CardTypeIcon } from '../cards/CardTypeIcon';
import { RichTextViewer } from '../editor/RichTextViewer';

function extractSnippet(plainText: string, normalizedQuery: string): string | null {
  if (!plainText || !normalizedQuery) return null;
  const normText = normalizeSearchText(plainText);
  const idx = normText.indexOf(normalizedQuery);
  if (idx === -1) return null;

  const start = Math.max(0, idx - 50);
  const end = Math.min(plainText.length, idx + normalizedQuery.length + 80);
  const prefix = start > 0 ? '…' : '';
  const suffix = end < plainText.length ? '…' : '';
  return `${prefix}${plainText.slice(start, end).replace(/\s+/g, ' ').trim()}${suffix}`;
}

export function CommandSearchModal() {
  const searchOpen = useUiStore((s) => s.searchOpen);
  const setSearchOpen = useUiStore((s) => s.setSearchOpen);
  const activeSessionId = useTableStore((s) => s.activeSessionId);
  const openCardOnTable = useTableStore((s) => s.openCard);

  const [query, setQuery] = useState('');
  const [previewSession, setPreviewSession] = useState<Session | null>(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();

  // Zjistíme aktuální kontext kampaně (pokud jsme v kampani nebo session)
  const campaignMatch = pathname.match(/^\/campaigns\/([^/]+)/);
  const currentSession = useLiveQuery(
    () => (activeSessionId ? db.sessions.get(activeSessionId) : undefined),
    [activeSessionId],
  );
  const currentCampaignId =
    campaignMatch?.[1] ?? currentSession?.campaignId ?? null;

  const normalized = normalizeSearchText(query.trim());

  const results = useLiveQuery(async () => {
    if (!searchOpen) {
      return {
        campaignCards: [],
        sessions: [],
        globalCards: [],
        campaigns: [],
        campaignNameMap: new Map<string, string>(),
      };
    }

    const [campaigns, sessions, allCards] = await Promise.all([
      db.campaigns.orderBy('updatedAt').reverse().toArray(),
      db.sessions.orderBy('updatedAt').reverse().toArray(),
      db.cards.toArray(),
    ]);

    const campaignNameMap = new Map<string, string>();
    for (const c of campaigns) campaignNameMap.set(c.id, c.name);

    const visibleCards = allCards.filter((c) => !c.hiddenInCatalog);

    if (!normalized) {
      const campaignCards = currentCampaignId
        ? visibleCards
            .filter((c) => c.campaignId === currentCampaignId)
            .slice(0, 6)
        : [];
      const recentSessions = sessions
        .sort((a, b) => {
          const aIn = a.campaignId === currentCampaignId ? 0 : 1;
          const bIn = b.campaignId === currentCampaignId ? 0 : 1;
          return aIn - bIn;
        })
        .slice(0, 5);
      const quickGlobal = visibleCards
        .filter((c) => c.scope === 'global' && c.tags.includes('dm-screen'))
        .slice(0, 6);

      return {
        campaignCards,
        sessions: recentSessions.map((s) => ({ session: s, snippet: s.summary ?? null })),
        globalCards: quickGlobal,
        campaigns: campaigns.slice(0, 4),
        campaignNameMap,
      };
    }

    const scoreCard = (c: (typeof visibleCards)[number]): number => {
      const t = normalizeSearchText(c.title);
      if (t === normalized) return 100;
      if (t.startsWith(normalized)) return 80;
      if (c.aliases.some((a) => normalizeSearchText(a).startsWith(normalized)))
        return 75;
      if (t.includes(normalized)) return 60;
      if (c.aliases.some((a) => normalizeSearchText(a).includes(normalized)))
        return 55;
      if (c.tags.some((tg) => normalizeSearchText(tg).includes(normalized)))
        return 40;
      if (normalizeSearchText(c.plainText).includes(normalized)) return 20;
      return 0;
    };

    const matchedCards = visibleCards
      .map((card) => ({ card, score: scoreCard(card) }))
      .filter((x) => x.score > 0)
      .sort((a, b) => b.score - a.score || a.card.title.localeCompare(b.card.title, 'cs'));

    const campaignCards = matchedCards
      .filter((x) => currentCampaignId && x.card.campaignId === currentCampaignId)
      .slice(0, 8)
      .map((x) => x.card);

    const globalCards = matchedCards
      .filter((x) => !currentCampaignId || x.card.campaignId !== currentCampaignId)
      .slice(0, 12)
      .map((x) => x.card);

    const matchedSessions = sessions
      .map((session) => {
        const titleMatch = normalizeSearchText(session.title).includes(normalized);
        const summaryMatch = session.summary
          ? normalizeSearchText(session.summary).includes(normalized)
          : false;
        const snippet = extractSnippet(session.plainText, normalized);
        if (!titleMatch && !summaryMatch && !snippet) return null;
        return { session, snippet: snippet ?? session.summary ?? null };
      })
      .filter((x): x is { session: Session; snippet: string | null } => Boolean(x))
      .sort((a, b) => {
        const aIn = a.session.campaignId === currentCampaignId ? 0 : 1;
        const bIn = b.session.campaignId === currentCampaignId ? 0 : 1;
        return aIn - bIn;
      })
      .slice(0, 8);

    const matchedCampaigns = campaigns
      .filter(
        (c) =>
          normalizeSearchText(c.name).includes(normalized) ||
          (c.description && normalizeSearchText(c.description).includes(normalized)),
      )
      .slice(0, 4);

    return {
      campaignCards,
      sessions: matchedSessions,
      globalCards,
      campaigns: matchedCampaigns,
      campaignNameMap,
    };
  }, [searchOpen, normalized, currentCampaignId]);

  useEffect(() => {
    if (!searchOpen) {
      setQuery('');
      setPreviewSession(null);
    }
  }, [searchOpen]);

  if (!searchOpen) return null;

  const openCardResult = (cardId: string) => {
    setSearchOpen(false);
    if (activeSessionId) {
      openCardOnTable(cardId);
    } else {
      navigate(`/cards/${cardId}`, {
        state: { from: inferOriginFromPathname(location.pathname) },
      });
    }
  };

  // Rychlý čtecí náhled starší session bez opuštění aktuální session
  if (previewSession) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div
          onClick={() => setPreviewSession(null)}
          className="fixed inset-0 bg-stone-950/60 backdrop-blur-[1px]"
        />
        <div className="relative z-10 flex max-h-[85vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-stone-700 dark:bg-stone-900">
          <div className="flex items-center justify-between gap-2 border-b border-stone-200 px-4 py-3 dark:border-stone-800">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-600">
                Náhled session #{previewSession.order}
              </div>
              <h3 className="text-base font-bold">{previewSession.title}</h3>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const id = previewSession.id;
                  setPreviewSession(null);
                  setSearchOpen(false);
                  navigate(`/sessions/${id}`);
                }}
                className="rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
              >
                Přejít na session
              </button>
              <button
                type="button"
                onClick={() => setPreviewSession(null)}
                className="rounded-lg p-1.5 text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            <RichTextViewer
              content={previewSession.content}
              className="text-sm leading-relaxed"
              onCardClick={(cardId) => {
                setPreviewSession(null);
                openCardResult(cardId);
              }}
            />
          </div>
        </div>
      </div>
    );
  }

  const hasAny =
    results &&
    (results.campaignCards.length > 0 ||
      results.sessions.length > 0 ||
      results.globalCards.length > 0 ||
      results.campaigns.length > 0);

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center p-4 pt-12 sm:pt-20">
      <div
        onClick={() => setSearchOpen(false)}
        className="fixed inset-0 bg-stone-950/55 backdrop-blur-[1px]"
      />
      <div className="relative z-10 w-full max-w-2xl overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-2xl dark:border-stone-700 dark:bg-stone-900">
        <div className="flex items-center gap-3 border-b border-stone-200 px-4 py-3.5 dark:border-stone-800">
          <Search className="h-5 w-5 text-stone-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Hledat karty, pravidla (i CZ aliasy), spelly, monstra i texty dřívějších sessions…"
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

        <div className="max-h-[65vh] space-y-4 overflow-y-auto p-3">
          {/* 1. Karty aktuální kampaně */}
          {results && results.campaignCards.length > 0 && (
            <div>
              <div className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400">
                Karty aktuální kampaně
              </div>
              <div className="space-y-1">
                {results.campaignCards.map((card) => {
                  const meta = CARD_TYPE_META[card.type];
                  const noteSubtype =
                    card.type === 'note' ? getNoteSubtype(card.data) : undefined;
                  const badgeClass = noteSubtype
                    ? NOTE_SUBTYPE_META[noteSubtype].badgeClass
                    : meta.badgeClass;
                  const label = noteSubtype
                    ? NOTE_SUBTYPE_META[noteSubtype].label
                    : meta.label;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => openCardResult(card.id)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${badgeClass}`}
                      >
                        <CardTypeIcon
                          type={card.type}
                          noteSubtype={noteSubtype}
                          className="h-3.5 w-3.5"
                        />
                      </span>
                      <span className="truncate font-medium">{card.title}</span>
                      <span className="ml-auto shrink-0 text-xs text-stone-400">
                        {label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 2. Sessions (včetně úryvků z dřívějších sessions!) */}
          {results && results.sessions.length > 0 && (
            <div>
              <div className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-stone-400">
                Sessions (scénáře)
              </div>
              <div className="space-y-1">
                {results.sessions.map(({ session, snippet }) => (
                  <div
                    key={session.id}
                    className="flex items-center gap-2 rounded-lg px-2.5 py-2 hover:bg-stone-100 dark:hover:bg-stone-800"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSearchOpen(false);
                        navigate(`/sessions/${session.id}`);
                      }}
                      className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                    >
                      <FileText className="mt-0.5 h-4 w-4 shrink-0 text-stone-500" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="truncate font-medium">
                            {session.title}
                          </span>
                          <span className="shrink-0 text-[11px] text-stone-400">
                            {results.campaignNameMap.get(session.campaignId)}
                          </span>
                        </div>
                        {snippet && (
                          <p className="mt-0.5 line-clamp-2 text-xs text-stone-500 dark:text-stone-400">
                            {snippet}
                          </p>
                        )}
                      </div>
                    </button>

                    {activeSessionId && session.id !== activeSessionId && (
                      <button
                        type="button"
                        onClick={() => setPreviewSession(session)}
                        title="Rychlý náhled bez opuštění aktuální session"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-semibold text-stone-600 hover:border-amber-400 hover:text-amber-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Náhled</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. Globální kompendium & Pravidla */}
          {results && results.globalCards.length > 0 && (
            <div>
              <div className="px-2 pb-1 text-xs font-semibold uppercase tracking-wider text-stone-400">
                {normalized
                  ? 'Pravidla & Kompendium'
                  : 'Rychlý přístup (DM Screen)'}
              </div>
              <div className="space-y-1">
                {results.globalCards.map((card) => {
                  const meta = CARD_TYPE_META[card.type];
                  const monsterVariant =
                    card.type === 'creature' &&
                    !hasRoleplayContent(card.data.roleplay) &&
                    hasStatBlock(card.data);
                  const noteSubtype =
                    card.type === 'note' ? getNoteSubtype(card.data) : undefined;
                  const badgeClass = noteSubtype
                    ? NOTE_SUBTYPE_META[noteSubtype].badgeClass
                    : meta.badgeClass;
                  const label = noteSubtype
                    ? NOTE_SUBTYPE_META[noteSubtype].label
                    : meta.label;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      onClick={() => openCardResult(card.id)}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-stone-100 dark:hover:bg-stone-800"
                    >
                      <span
                        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${badgeClass}`}
                      >
                        <CardTypeIcon
                          type={card.type}
                          monsterVariant={monsterVariant}
                          noteSubtype={noteSubtype}
                          className="h-3.5 w-3.5"
                        />
                      </span>
                      <span className="truncate font-medium">{card.title}</span>
                      {card.aliases.length > 0 && (
                        <span className="truncate text-xs text-stone-400">
                          ({card.aliases[0]})
                        </span>
                      )}
                      <span className="ml-auto shrink-0 text-xs text-stone-400">
                        {label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* 4. Kampaně */}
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

          {results && !hasAny && (
            <div className="py-10 text-center text-sm text-stone-500 dark:text-stone-400">
              Pro „{query}“ nebylo nic nalezeno.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

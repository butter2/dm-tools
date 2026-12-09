import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { deleteCard } from '../../db/cardRepository';
import {
  DEFAULT_PAGE_SIZE,
  createDefaultFilterState,
  useCardsViewStore,
} from '../../store/useCardsViewStore';
import type { Card, CardType, Ruleset } from '../../types/models';
import type { ReturnOrigin } from '../../utils/navigation';
import {
  ACTION_SLOTS,
  CARD_TYPES,
  CARD_TYPE_META,
  formatSpellLevel,
  hasRoleplayContent,
  hasStatBlock,
  normalizeSearchText,
} from './cardMeta';
import { CardTypeIcon } from './CardTypeIcon';

interface CardListViewProps {
  /** Unikátní klíč pohledu pro zapamatování filtrů a pozice scrollu (např. 'global' nebo 'campaign:<id>') */
  viewKey: string;
  cards: Card[];
  /** Kontext pro tlačítko Zpět při otevření nebo editaci karty z tohoto seznamu */
  backOrigin?: ReturnOrigin;
  newCardUrl: string;
  newCardLabel?: string;
  showRulesetFilter?: boolean;
  emptyTitle?: string;
  emptyDescription?: string;
}

const DEFAULT_STATE = createDefaultFilterState();

function getCardSubtitle(card: Card): string {
  switch (card.type) {
    case 'creature': {
      const parts: string[] = [];
      if (card.data.roleplay?.role) parts.push(card.data.roleplay.role);
      if (card.data.roleplay?.race) parts.push(card.data.roleplay.race);
      if (card.data.statBlockMode === 'inline' && card.data.statBlock) {
        const sb = card.data.statBlock;
        parts.push(`AC ${sb.ac}`, `HP ${sb.hp}`, `CR ${sb.cr}`);
      } else if (
        card.data.statBlockMode === 'template' &&
        card.data.statBlockTemplateId
      ) {
        parts.push('Stat block ze šablony');
      }
      const linksCount =
        (card.data.locationCardIds?.length ?? 0) +
        (card.data.itemCardIds?.length ?? 0) +
        (card.data.abilityCardIds?.length ?? 0) +
        (card.data.spellCardIds?.length ?? 0);
      if (linksCount > 0) parts.push(`${linksCount} vazeb`);
      return parts.join(' · ');
    }
    case 'ability': {
      const slotLabel =
        ACTION_SLOTS.find((s) => s.value === card.data.slot)?.sectionTitle ??
        card.data.slot;
      const parts = [slotLabel];
      if (card.data.usage) parts.push(card.data.usage);
      const eff = card.data.effect;
      if (eff?.save) parts.push(`${eff.save.targetSave.toUpperCase()} save`);
      if (eff?.damageOrHeal[0]) {
        parts.push(`${eff.damageOrHeal[0].dice} ${eff.damageOrHeal[0].type}`);
      }
      if (eff?.conditions.length) {
        parts.push(eff.conditions.join(', '));
      }
      return parts.join(' · ');
    }
    case 'spell': {
      const parts = [
        formatSpellLevel(card.data.level, card.data.school),
        card.data.castingTime,
        card.data.range,
      ];
      if (card.data.effect?.areaOfEffect) {
        parts.push(card.data.effect.areaOfEffect);
      }
      if (card.data.effect?.conditions.length) {
        parts.push(card.data.effect.conditions.join(', '));
      }
      return parts.join(' · ');
    }
    case 'location':
      return card.data.region || card.summary || '';
    case 'item': {
      const parts = [card.data.category, card.data.rarity, card.data.cost];
      if (card.data.effect?.damageOrHeal[0]) {
        parts.push(
          `${card.data.effect.damageOrHeal[0].dice} ${card.data.effect.damageOrHeal[0].type}`,
        );
      }
      return parts.filter(Boolean).join(' · ');
    }
    case 'rule':
      return card.summary || card.data.category;
    case 'note':
      return card.data.category || card.summary || '';
  }
}

export function CardListView({
  viewKey,
  cards,
  backOrigin,
  newCardUrl,
  newCardLabel = 'Nová karta',
  showRulesetFilter = false,
  emptyTitle = 'Zatím tu nejsou žádné karty',
  emptyDescription = 'Vytvoř první kartu (postavu/tvora, lokaci, item, spell nebo pravidlo).',
}: CardListViewProps) {
  const linkState = backOrigin ? { from: backOrigin } : undefined;
  const viewState = useCardsViewStore((s) => s.views[viewKey] ?? DEFAULT_STATE);
  const updateView = useCardsViewStore((s) => s.updateView);

  const {
    selectedType,
    creatureSubFilter,
    selectedRuleset,
    showHiddenSubcards,
    query,
    visibleCount,
    scrollY,
  } = viewState;

  const visibleBaseCards = useMemo(
    () =>
      showHiddenSubcards ? cards : cards.filter((c) => !c.hiddenInCatalog),
    [cards, showHiddenSubcards],
  );

  const hiddenCount = cards.length - visibleBaseCards.length;

  const typeCounts = useMemo(() => {
    const counts = new Map<CardType, number>();
    for (const c of visibleBaseCards) {
      counts.set(c.type, (counts.get(c.type) ?? 0) + 1);
    }
    return counts;
  }, [visibleBaseCards]);

  const filtered = useMemo(() => {
    const q = normalizeSearchText(query.trim());
    return visibleBaseCards
      .filter((card) => {
        if (selectedType !== 'all' && card.type !== selectedType) return false;
        if (selectedType === 'creature' && card.type === 'creature') {
          if (
            creatureSubFilter === 'roleplay' &&
            !hasRoleplayContent(card.data.roleplay)
          ) {
            return false;
          }
          if (creatureSubFilter === 'statblock' && !hasStatBlock(card.data)) {
            return false;
          }
        }
        if (
          showRulesetFilter &&
          selectedRuleset !== 'all' &&
          card.ruleset !== 'any' &&
          card.ruleset !== selectedRuleset
        ) {
          return false;
        }
        if (!q) return true;
        return (
          normalizeSearchText(card.title).includes(q) ||
          card.aliases.some((a) => normalizeSearchText(a).includes(q)) ||
          card.tags.some((t) => normalizeSearchText(t).includes(q)) ||
          normalizeSearchText(card.plainText).includes(q)
        );
      })
      .sort((a, b) => a.title.localeCompare(b.title, 'cs'));
  }, [
    visibleBaseCards,
    selectedType,
    creatureSubFilter,
    selectedRuleset,
    showRulesetFilter,
    query,
  ]);

  const renderedCards = useMemo(
    () => filtered.slice(0, visibleCount),
    [filtered, visibleCount],
  );
  const hasMore = visibleCount < filtered.length;

  // Sledování aktuální scroll pozice a její uložení při odchodu z obrazovky
  const latestScrollRef = useRef(scrollY);
  const restoredForKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const onScroll = () => {
      latestScrollRef.current = window.scrollY;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      updateView(viewKey, { scrollY: latestScrollRef.current });
    };
  }, [viewKey, updateView]);

  // Okamžitá obnova uložené scroll pozice po návratu na seznam
  useLayoutEffect(() => {
    if (restoredForKeyRef.current === viewKey) return;
    if (cards.length === 0) return;
    restoredForKeyRef.current = viewKey;
    if (scrollY > 0) {
      window.scrollTo({ top: scrollY, behavior: 'instant' as ScrollBehavior });
      latestScrollRef.current = scrollY;
    }
  }, [viewKey, cards.length, scrollY]);

  // Automatický lazy load dalších +60 karet při doscrollování k patičce seznamu
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!hasMore || !sentinelRef.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          updateView(viewKey, {
            visibleCount: visibleCount + DEFAULT_PAGE_SIZE,
          });
        }
      },
      { rootMargin: '400px' },
    );
    observer.observe(sentinelRef.current);
    return () => observer.disconnect();
  }, [hasMore, visibleCount, viewKey, updateView]);

  const handleDelete = async (card: Card) => {
    const ok = window.confirm(`Opravdu smazat kartu „${card.title}“?`);
    if (!ok) return;
    await deleteCard(card.id);
  };

  const saveScrollNow = () => {
    latestScrollRef.current = window.scrollY;
    updateView(viewKey, { scrollY: window.scrollY });
  };

  return (
    <div className="space-y-4">
      {/* Vyhledávání + filtr edice */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={query}
            onChange={(e) =>
              updateView(viewKey, {
                query: e.target.value,
                visibleCount: DEFAULT_PAGE_SIZE,
                scrollY: 0,
              })
            }
            placeholder="Filtrovat podle názvu, aliasu, tagu…"
            className="h-10 w-full rounded-xl border border-stone-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-stone-700 dark:bg-stone-900"
          />
        </div>

        {showRulesetFilter && (
          <div className="flex items-center rounded-xl border border-stone-200 bg-white p-1 text-xs font-semibold dark:border-stone-700 dark:bg-stone-900">
            {(
              [
                ['all', 'Vše'],
                ['5e-2014', '2014'],
                ['5e-2024', '2024'],
              ] as Array<[Ruleset | 'all', string]>
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() =>
                  updateView(viewKey, {
                    selectedRuleset: val,
                    visibleCount: DEFAULT_PAGE_SIZE,
                    scrollY: 0,
                  })
                }
                className={`rounded-lg px-2.5 py-1.5 transition ${
                  selectedRuleset === val
                    ? 'bg-amber-600 text-white'
                    : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Filtry podle typu karty */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() =>
            updateView(viewKey, {
              selectedType: 'all',
              creatureSubFilter: 'all',
              visibleCount: DEFAULT_PAGE_SIZE,
              scrollY: 0,
            })
          }
          className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
            selectedType === 'all'
              ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
              : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700'
          }`}
        >
          Vše ({visibleBaseCards.length})
        </button>

        {CARD_TYPES.map((type) => {
          const meta = CARD_TYPE_META[type];
          const count = typeCounts.get(type) ?? 0;
          const active = selectedType === type;
          return (
            <button
              key={type}
              type="button"
              onClick={() =>
                updateView(viewKey, {
                  selectedType: type,
                  visibleCount: DEFAULT_PAGE_SIZE,
                  scrollY: 0,
                })
              }
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                active
                  ? `${meta.badgeClass} ring-2 ring-amber-500/50`
                  : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700'
              }`}
            >
              <CardTypeIcon type={type} className="h-3.5 w-3.5" />
              <span>{meta.pluralLabel}</span>
              <span className="opacity-70">({count})</span>
            </button>
          );
        })}
      </div>

      {/* Podfiltr pro sjednocenou kategorii Postavy & Tvorové */}
      {selectedType === 'creature' && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-stone-400">Zobrazit:</span>
          {(
            [
              ['all', 'Všechny postavy a tvory'],
              ['roleplay', 'S roleplay sekcí (NPC)'],
              ['statblock', 'Se stat blockem (bojové)'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() =>
                updateView(viewKey, {
                  creatureSubFilter: val,
                  visibleCount: DEFAULT_PAGE_SIZE,
                  scrollY: 0,
                })
              }
              className={`rounded-lg px-2.5 py-1 font-medium transition ${
                creatureSubFilter === val
                  ? 'bg-rose-100 text-rose-900 dark:bg-rose-900/40 dark:text-rose-200'
                  : 'text-stone-500 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}

      {/* Přepínač pro dílčí schopnosti SRD monster (drží si stav v store) */}
      {hiddenCount > 0 &&
        (selectedType === 'ability' || selectedType === 'all') && (
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-stone-500 dark:text-stone-400">
            <input
              type="checkbox"
              checked={showHiddenSubcards}
              onChange={(e) =>
                updateView(viewKey, {
                  showHiddenSubcards: e.target.checked,
                  visibleCount: DEFAULT_PAGE_SIZE,
                })
              }
              className="h-3.5 w-3.5 accent-amber-600"
            />
            <span>
              Zobrazit i dílčí schopnosti SRD monster ({hiddenCount})
            </span>
          </label>
        )}

      {/* Seznam karet (postupně načítaný po 60 položkách) */}
      {cards.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white/60 p-10 text-center dark:border-stone-700 dark:bg-stone-900/40">
          <h3 className="text-base font-semibold">{emptyTitle}</h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-stone-500 dark:text-stone-400">
            {emptyDescription}
          </p>
          <Link
            to={newCardUrl}
            state={linkState}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-700"
          >
            <Plus className="h-4 w-4" />
            <span>{newCardLabel}</span>
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-400">
          Žádná karta neodpovídá zvolenému filtru.
        </div>
      ) : (
        <div className="space-y-2">
          {renderedCards.map((card) => {
            const meta = CARD_TYPE_META[card.type];
            const subtitle = getCardSubtitle(card);
            const monsterVariant =
              card.type === 'creature' &&
              !hasRoleplayContent(card.data.roleplay) &&
              hasStatBlock(card.data);
            return (
              <div
                key={card.id}
                className="flex items-center gap-3 rounded-2xl border border-stone-200 bg-white p-3.5 shadow-xs transition hover:border-amber-400/80 dark:border-stone-800 dark:bg-stone-900 dark:hover:border-amber-600/60"
              >
                <Link
                  to={`/cards/${card.id}`}
                  state={linkState}
                  onClick={saveScrollNow}
                  className="group flex min-w-0 flex-1 items-center gap-3"
                >
                  <div
                    className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.badgeClass}`}
                  >
                    <CardTypeIcon
                      type={card.type}
                      monsterVariant={monsterVariant}
                      className="h-4 w-4"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate font-semibold text-stone-900 group-hover:text-amber-700 dark:text-stone-100 dark:group-hover:text-amber-400">
                        {card.title}
                      </h3>
                      {card.aliases.length > 0 && (
                        <span className="truncate text-xs text-stone-400">
                          ({card.aliases[0]})
                        </span>
                      )}
                      {card.ruleset !== 'any' && (
                        <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-500 dark:bg-stone-800 dark:text-stone-400">
                          {card.ruleset === '5e-2014' ? '2014' : '2024'}
                        </span>
                      )}
                    </div>
                    {subtitle && (
                      <p className="mt-0.5 truncate text-xs text-stone-500 dark:text-stone-400">
                        {subtitle}
                      </p>
                    )}
                  </div>
                </Link>

                <div className="flex shrink-0 items-center gap-1">
                  <Link
                    to={`/cards/${card.id}/edit`}
                    state={linkState}
                    onClick={saveScrollNow}
                    title="Upravit kartu"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 text-stone-600 transition hover:border-amber-400 hover:bg-amber-50 hover:text-amber-700 dark:border-stone-700 dark:text-stone-300 dark:hover:border-amber-600 dark:hover:bg-amber-900/30 dark:hover:text-amber-300"
                  >
                    <Pencil className="h-4 w-4" />
                  </Link>
                  {!card.isSystem && (
                    <button
                      type="button"
                      onClick={() => void handleDelete(card)}
                      title="Smazat kartu"
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-stone-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* Lazy-load sentinel + záložní tlačítko */}
          {hasMore && (
            <div ref={sentinelRef} className="py-4 text-center">
              <button
                type="button"
                onClick={() =>
                  updateView(viewKey, {
                    visibleCount: visibleCount + DEFAULT_PAGE_SIZE,
                  })
                }
                className="rounded-xl border border-stone-200 bg-white px-4 py-2 text-xs font-semibold text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:bg-stone-800"
              >
                Zobrazeno {renderedCards.length} z {filtered.length} — Načíst
                další
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

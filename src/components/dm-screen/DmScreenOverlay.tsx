import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  ArrowRight,
  Columns2,
  ExternalLink,
  Plus,
  Search,
  Settings2,
  Shield,
  X,
} from 'lucide-react';
import { db } from '../../db/database';
import { useUiStore } from '../../store/useUiStore';
import { useTableStore } from '../../store/useTableStore';
import type { Card, DmScreenPin } from '../../types/models';
import { inferOriginFromPathname } from '../../utils/navigation';
import {
  CARD_TYPE_META,
  normalizeSearchText,
} from '../cards/cardMeta';
import { CardTypeIcon } from '../cards/CardTypeIcon';

function PinCardPicker({
  pinnedCardIds,
  onPin,
  onClose,
}: {
  pinnedCardIds: Set<string>;
  onPin: (card: Card) => void;
  onClose: () => void;
}) {
  const [q, setQ] = useState('');
  const allCards = useLiveQuery(() => db.cards.toArray(), []);

  const options = useMemo(() => {
    const norm = normalizeSearchText(q.trim());
    return (allCards ?? [])
      .filter((c) => {
        if (c.hiddenInCatalog || pinnedCardIds.has(c.id)) return false;
        if (!norm) return c.type === 'rule';
        return (
          normalizeSearchText(c.title).includes(norm) ||
          c.aliases.some((a) => normalizeSearchText(a).includes(norm))
        );
      })
      .sort((a, b) => a.title.localeCompare(b.title, 'cs'))
      .slice(0, 14);
  }, [allCards, pinnedCardIds, q]);

  return (
    <div className="mb-4 rounded-xl border border-amber-300/80 bg-amber-50/40 p-3 dark:border-amber-800/70 dark:bg-amber-950/20">
      <div className="flex items-center gap-2">
        <Search className="h-4 w-4 text-stone-400" />
        <input
          type="text"
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Vyhledej libovolnou kartu (pravidlo, kondici, spell, vlastní house rule) k připnutí…"
          className="w-full bg-transparent text-sm outline-none placeholder:text-stone-400"
        />
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1 text-stone-400 hover:bg-stone-200/70 dark:hover:bg-stone-800"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-2 max-h-48 space-y-1 overflow-y-auto">
        {options.length === 0 ? (
          <div className="px-2 py-3 text-xs text-stone-400">
            Žádná další karta k připnutí nenalezena.
          </div>
        ) : (
          options.map((card) => {
            const meta = CARD_TYPE_META[card.type];
            return (
              <button
                key={card.id}
                type="button"
                onClick={() => onPin(card)}
                className="flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-left text-xs hover:bg-white dark:hover:bg-stone-900"
              >
                <span
                  className={`flex h-5 w-5 shrink-0 items-center justify-center rounded ${meta.badgeClass}`}
                >
                  <CardTypeIcon type={card.type} className="h-3 w-3" />
                </span>
                <span className="truncate font-semibold">{card.title}</span>
                {card.aliases.length > 0 && (
                  <span className="truncate text-stone-400">
                    ({card.aliases[0]})
                  </span>
                )}
                <span className="ml-auto shrink-0 font-semibold text-amber-700 dark:text-amber-400">
                  + Připnout
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

export function DmScreenOverlay() {
  const dmScreenOpen = useUiStore((s) => s.dmScreenOpen);
  const setDmScreenOpen = useUiStore((s) => s.setDmScreenOpen);
  const activeSessionId = useTableStore((s) => s.activeSessionId);
  const openCardOnTable = useTableStore((s) => s.openCard);
  const location = useLocation();
  const navigate = useNavigate();

  const [filter, setFilter] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);

  const items = useLiveQuery(async () => {
    if (!dmScreenOpen) return [];
    const pins = await db.dmScreenPins.orderBy('order').toArray();
    if (pins.length === 0) return [];
    const cards = await db.cards.bulkGet(pins.map((p) => p.cardId));
    const cardMap = new Map<string, Card>();
    for (const c of cards) {
      if (c) cardMap.set(c.id, c);
    }
    return pins
      .map((pin) => {
        const card = cardMap.get(pin.cardId);
        return card ? { pin, card } : null;
      })
      .filter((x): x is { pin: DmScreenPin; card: Card } => Boolean(x));
  }, [dmScreenOpen]);

  const pinnedIds = useMemo(
    () => new Set((items ?? []).map((i) => i.pin.cardId)),
    [items],
  );

  const filteredItems = useMemo(() => {
    const norm = normalizeSearchText(filter.trim());
    if (!norm) return items ?? [];
    return (items ?? []).filter(
      ({ card, pin }) =>
        normalizeSearchText(card.title).includes(norm) ||
        card.aliases.some((a) => normalizeSearchText(a).includes(norm)) ||
        (pin.group && normalizeSearchText(pin.group).includes(norm)) ||
        normalizeSearchText(card.plainText).includes(norm),
    );
  }, [items, filter]);

  if (!dmScreenOpen) return null;

  const handleOpenCard = (cardId: string) => {
    setDmScreenOpen(false);
    if (activeSessionId) {
      openCardOnTable(cardId);
    } else {
      navigate(`/cards/${cardId}`, {
        state: { from: inferOriginFromPathname(location.pathname) },
      });
    }
  };

  const handlePinCard = async (card: Card) => {
    const allPins = await db.dmScreenPins.toArray();
    const maxOrder = allPins.reduce((m, p) => Math.max(m, p.order), 0);
    const hasWideTable =
      card.type === 'rule' &&
      Boolean(card.data.quickTable && card.data.quickTable.headers.length >= 3);
    await db.dmScreenPins.add({
      id: crypto.randomUUID(),
      cardId: card.id,
      order: maxOrder + 1,
      size: hasWideTable ? 'wide' : 'compact',
    });
  };

  const handleUnpin = async (pinId: string) => {
    await db.dmScreenPins.delete(pinId);
  };

  const handleToggleSize = async (pin: DmScreenPin) => {
    await db.dmScreenPins.update(pin.id, {
      size: pin.size === 'wide' ? 'compact' : 'wide',
    });
  };

  const handleMove = async (index: number, direction: -1 | 1) => {
    const list = items ?? [];
    const target = index + direction;
    if (target < 0 || target >= list.length) return;
    const a = list[index].pin;
    const b = list[target].pin;
    await db.transaction('rw', [db.dmScreenPins], async () => {
      await db.dmScreenPins.update(a.id, { order: b.order });
      await db.dmScreenPins.update(b.id, { order: a.order });
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
      <div
        onClick={() => setDmScreenOpen(false)}
        className="fixed inset-0 bg-stone-950/65 backdrop-blur-[2px]"
      />

      <div className="relative z-10 flex h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-stone-200 bg-[var(--paper-bg)] shadow-2xl dark:border-stone-700">
        {/* Hlavička DM Screenu */}
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-200 bg-white px-4 py-3 dark:border-stone-800 dark:bg-stone-900">
          <div className="flex items-center gap-2">
            <Shield className="h-5 w-5 text-amber-600" />
            <h2 className="text-base font-bold sm:text-lg">DM Screen</h2>
            <span className="rounded-full bg-stone-100 px-2 py-0.5 text-xs font-semibold text-stone-500 dark:bg-stone-800 dark:text-stone-400">
              {(items ?? []).length}
            </span>
          </div>

          <div className="flex flex-1 items-center justify-end gap-2">
            <div className="relative hidden max-w-xs flex-1 sm:block">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
                placeholder="Filtrovat na DM Screenu…"
                className="h-9 w-full rounded-xl border border-stone-200 bg-stone-50 pl-8 pr-3 text-xs outline-none focus:border-amber-500 focus:bg-white dark:border-stone-700 dark:bg-stone-950"
              />
            </div>

            <button
              type="button"
              onClick={() => setPickerOpen((v) => !v)}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber-600 px-3 text-xs font-semibold text-white transition hover:bg-amber-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Připnout kartu</span>
            </button>

            <button
              type="button"
              onClick={() => setEditMode((v) => !v)}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition ${
                editMode
                  ? 'border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
                  : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200'
              }`}
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">
                {editMode ? 'Hotovo' : 'Upravit'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setDmScreenOpen(false)}
              aria-label="Zavřít DM Screen"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-stone-500 hover:bg-stone-100 dark:hover:bg-stone-800"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </header>

        {/* Obsah — mřížka dlaždic („Start menu“) */}
        <div className="flex-1 overflow-y-auto p-4">
          {pickerOpen && (
            <PinCardPicker
              pinnedCardIds={pinnedIds}
              onPin={(card) => void handlePinCard(card)}
              onClose={() => setPickerOpen(false)}
            />
          )}

          {filteredItems.length === 0 ? (
            <div className="py-16 text-center text-sm text-stone-500 dark:text-stone-400">
              {(items ?? []).length === 0
                ? 'Na DM Screenu zatím nemáš připnuté žádné karty. Klikni na „+ Připnout kartu“ nebo v Nastavení načti SRD 2014.'
                : 'Žádná připnutá dlaždice neodpovídá filtru.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 lg:grid-cols-3">
              {filteredItems.map(({ pin, card }, idx) => {
                const meta = CARD_TYPE_META[card.type];
                const quickTable =
                  card.type === 'rule' ? card.data.quickTable : undefined;

                return (
                  <article
                    key={pin.id}
                    className={`flex flex-col overflow-hidden rounded-2xl border border-stone-200 border-t-4 bg-white shadow-xs dark:border-stone-800 dark:bg-stone-900 ${meta.accentBorderClass} ${
                      pin.size === 'wide' ? 'md:col-span-2' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-stone-100 px-3.5 py-2.5 dark:border-stone-800">
                      <button
                        type="button"
                        onClick={() => handleOpenCard(card.id)}
                        className="group flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <span
                          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${meta.badgeClass}`}
                        >
                          <CardTypeIcon
                            type={card.type}
                            className="h-3.5 w-3.5"
                          />
                        </span>
                        <h3 className="truncate text-sm font-bold text-stone-900 group-hover:text-amber-700 dark:text-stone-100 dark:group-hover:text-amber-400">
                          {card.title}
                        </h3>
                        <ExternalLink className="h-3.5 w-3.5 shrink-0 text-stone-300 opacity-0 transition group-hover:opacity-100" />
                      </button>

                      {editMode && (
                        <div className="flex shrink-0 items-center gap-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => void handleMove(idx, -1)}
                            title="Posunout doleva"
                            className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 disabled:opacity-30 dark:hover:bg-stone-800"
                          >
                            <ArrowLeft className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === filteredItems.length - 1}
                            onClick={() => void handleMove(idx, 1)}
                            title="Posunout doprava"
                            className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 disabled:opacity-30 dark:hover:bg-stone-800"
                          >
                            <ArrowRight className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleSize(pin)}
                            title="Přepnout šířku (1 / 2 sloupce)"
                            className="rounded p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800"
                          >
                            <Columns2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleUnpin(pin.id)}
                            title="Odepnout z DM Screenu"
                            className="rounded p-1 text-stone-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="flex-1 p-3.5 text-xs">
                      {card.summary && (
                        <p className="mb-2 text-stone-500 dark:text-stone-400">
                          {card.summary}
                        </p>
                      )}

                      {quickTable && quickTable.headers.length > 0 ? (
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse text-left text-xs">
                            <thead>
                              <tr className="border-b border-stone-200 dark:border-stone-800">
                                {quickTable.headers.map((h, i) => (
                                  <th
                                    key={i}
                                    className="py-1 pr-2 font-bold text-stone-700 dark:text-stone-300"
                                  >
                                    {h}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              {quickTable.rows.map((row, rIdx) => (
                                <tr
                                  key={rIdx}
                                  className="border-b border-stone-100 last:border-b-0 dark:border-stone-800/60"
                                >
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className={`py-1 pr-2 align-top ${
                                        cIdx === 0
                                          ? 'font-semibold text-stone-900 dark:text-stone-100'
                                          : 'text-stone-600 dark:text-stone-300'
                                      }`}
                                    >
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="line-clamp-4 whitespace-pre-wrap text-stone-600 dark:text-stone-300">
                          {card.plainText}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Layers, Pin, Trash2, X } from 'lucide-react';
import { db } from '../../db/database';
import {
  clearSessionTray,
  removeCardFromTray,
} from '../../db/runtimeRepository';
import { useTableStore } from '../../store/useTableStore';
import type { Card } from '../../types/models';
import {
  CARD_TYPE_META,
  NOTE_SUBTYPE_META,
  getNoteSubtype,
  hasRoleplayContent,
  hasStatBlock,
} from '../cards/cardMeta';
import { CardTypeIcon } from '../cards/CardTypeIcon';

interface ActiveTrayProps {
  sessionId: string;
}

export function ActiveTray({ sessionId }: ActiveTrayProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const windows = useTableStore((s) => s.windows);
  const openCard = useTableStore((s) => s.openCard);
  const closeCardWindow = useTableStore((s) => s.closeCardWindow);
  const closeAllWindows = useTableStore((s) => s.closeAllWindows);

  const trayCards = useLiveQuery(async () => {
    const runtime = await db.sessionRuntime.get(sessionId);
    const ids = runtime?.activeTrayCardIds ?? [];
    if (ids.length === 0) return [];
    const fetched = await db.cards.bulkGet(ids);
    return fetched.filter((c): c is Card => Boolean(c));
  }, [sessionId]);

  const cards = trayCards ?? [];

  const handleCardTap = (cardId: string) => {
    const existingWin = windows.find((w) => w.cardId === cardId);
    if (existingWin && !existingWin.pinned) {
      closeCardWindow(cardId);
    } else {
      openCard(cardId, { addToTray: false });
    }
    setMobileOpen(false);
  };

  const handleRemove = async (cardId: string) => {
    closeCardWindow(cardId);
    await removeCardFromTray(sessionId, cardId);
  };

  const handleClearAll = async () => {
    closeAllWindows();
    await clearSessionTray(sessionId);
    setMobileOpen(false);
  };

  const trayBody = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-stone-200 px-3 py-2.5 dark:border-stone-800">
        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-300">
          <Layers className="h-3.5 w-3.5 text-amber-600" />
          <span>Na stole</span>
          <span className="rounded-full bg-stone-200 px-1.5 py-0.5 text-[10px] text-stone-700 dark:bg-stone-800 dark:text-stone-300">
            {cards.length}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Zavřít panel"
          className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 dark:hover:bg-stone-800 md:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {cards.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center px-4 text-center text-xs text-stone-400">
          <Layers className="mb-2 h-6 w-6 opacity-50" />
          <p>
            Klepni na libovolnou <strong className="text-stone-500 dark:text-stone-300">@pilulku</strong> ve
            scénáři nebo vyhledej kartu přes <kbd className="rounded border border-stone-300 px-1 dark:border-stone-700">Ctrl+K</kbd>.
          </p>
          <p className="mt-2 opacity-80">
            Karta se otevře nad scénářem a zůstane tu po ruce pro celou scénu.
          </p>
        </div>
      ) : (
        <>
          <div className="flex-1 space-y-1.5 overflow-y-auto p-2.5">
            {cards.map((card) => {
              const meta = CARD_TYPE_META[card.type];
              const openWin = windows.find((w) => w.cardId === card.id);
              const monsterVariant =
                card.type === 'creature' &&
                !hasRoleplayContent(card.data.roleplay) &&
                hasStatBlock(card.data);

              return (
                <div
                  key={card.id}
                  className={`group flex items-center gap-1 rounded-xl border transition ${
                    openWin
                      ? 'border-amber-400 bg-amber-50/70 shadow-xs dark:border-amber-600/70 dark:bg-amber-950/30'
                      : 'border-stone-200/80 bg-white hover:border-stone-300 dark:border-stone-800 dark:bg-stone-900/90 dark:hover:border-stone-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => handleCardTap(card.id)}
                    className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-2.5 text-left"
                  >
                    <span
                      className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-lg ${
                        card.type === 'note'
                          ? NOTE_SUBTYPE_META[getNoteSubtype(card.data)]
                              .badgeClass
                          : meta.badgeClass
                      }`}
                    >
                      <CardTypeIcon
                        type={card.type}
                        monsterVariant={monsterVariant}
                        noteSubtype={
                          card.type === 'note'
                            ? getNoteSubtype(card.data)
                            : undefined
                        }
                        className="h-3.5 w-3.5"
                      />
                    </span>
                    <span className="truncate text-xs font-semibold text-stone-800 dark:text-stone-100">
                      {card.title}
                    </span>
                    {openWin?.pinned && (
                      <Pin className="ml-auto h-3 w-3 shrink-0 text-amber-600 dark:text-amber-400" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleRemove(card.id)}
                    title="Odebrat ze stolu"
                    className="mr-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-stone-400 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50 dark:hover:text-red-400"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}
          </div>

          <div className="border-t border-stone-200 p-2.5 dark:border-stone-800">
            <button
              type="button"
              onClick={() => void handleClearAll()}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-stone-200 bg-white py-2 text-xs font-semibold text-stone-600 transition hover:border-red-300 hover:bg-red-50 hover:text-red-700 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300 dark:hover:border-red-900 dark:hover:bg-red-950/40 dark:hover:text-red-300"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Vyčistit stůl</span>
            </button>
          </div>
        </>
      )}
    </div>
  );

  return (
    <>
      {/* Desktop & Tablet landscape: pevný pravý proužek */}
      <aside className="sticky top-14 hidden h-[calc(100vh-3.5rem)] w-60 shrink-0 border-l border-stone-200 bg-white/80 backdrop-blur-xs dark:border-stone-800 dark:bg-stone-900/75 md:flex md:flex-col">
        {trayBody}
      </aside>

      {/* Mobil / Tablet portrait: plovoucí tlačítko + vysouvací šuplík zprava */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="fixed bottom-4 right-4 z-30 flex h-12 items-center gap-2 rounded-full bg-amber-600 px-4 text-sm font-semibold text-white shadow-lg transition hover:bg-amber-700 active:scale-95 md:hidden"
      >
        <Layers className="h-4 w-4" />
        <span>Na stole ({cards.length})</span>
      </button>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex justify-end md:hidden">
          <div
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-stone-950/50 backdrop-blur-[1px]"
          />
          <aside className="relative z-10 h-full w-72 max-w-[85vw] border-l border-stone-200 bg-white shadow-2xl dark:border-stone-800 dark:bg-stone-900">
            {trayBody}
          </aside>
        </div>
      )}
    </>
  );
}

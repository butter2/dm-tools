import { useRef } from 'react';
import { Link, useLocation } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ExternalLink,
  GripHorizontal,
  Maximize2,
  Minimize2,
  Pin,
  PinOff,
  X,
} from 'lucide-react';
import { db } from '../../db/database';
import { useTableStore, type FloatingWindow } from '../../store/useTableStore';
import {
  CARD_TYPE_META,
  NOTE_SUBTYPE_META,
  getNoteSubtype,
  hasRoleplayContent,
  hasStatBlock,
} from '../cards/cardMeta';
import { CardTypeIcon } from '../cards/CardTypeIcon';
import { CardRenderer } from '../cards/CardRenderer';

interface FloatingCardWindowProps {
  win: FloatingWindow;
}

export function FloatingCardWindow({ win }: FloatingCardWindowProps) {
  const openCard = useTableStore((s) => s.openCard);
  const closeWindow = useTableStore((s) => s.closeWindow);
  const togglePin = useTableStore((s) => s.togglePin);
  const moveWindow = useTableStore((s) => s.moveWindow);
  const toggleWindowSize = useTableStore((s) => s.toggleWindowSize);
  const bringToFront = useTableStore((s) => s.bringToFront);
  const activeSessionId = useTableStore((s) => s.activeSessionId);
  const location = useLocation();

  const card = useLiveQuery(
    () => (win.cardId ? db.cards.get(win.cardId) : undefined),
    [win.cardId],
  );
  const activeSession = useLiveQuery(
    () => (activeSessionId ? db.sessions.get(activeSessionId) : undefined),
    [activeSessionId],
  );

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Nezačínat drag při kliku na tlačítka v hlavičce
    if ((e.target as HTMLElement).closest('button, a')) return;
    bringToFront(win.windowId);
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origX: win.x,
      origY: win.y,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > 5) {
      drag.moved = true;
    }

    if (drag.moved) {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const nextX = Math.max(8, Math.min(drag.origX + dx, vw - Math.min(win.width, vw - 16) - 8));
      const nextY = Math.max(60, Math.min(drag.origY + dy, vh - 100));
      moveWindow(win.windowId, nextX, nextY, true);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
    }
  };

  const meta = card ? CARD_TYPE_META[card.type] : CARD_TYPE_META.note;
  const monsterVariant =
    card?.type === 'creature' &&
    !hasRoleplayContent(card.data.roleplay) &&
    hasStatBlock(card.data);
  const isWide = win.width >= 500;

  return (
    <section
      style={{
        left: win.x,
        top: win.y,
        width: win.width,
        zIndex: win.zIndex,
      }}
      onPointerDown={() => bringToFront(win.windowId)}
      onClick={(e) => e.stopPropagation()}
      className={`fixed flex max-h-[78vh] max-w-[calc(100vw-16px)] flex-col overflow-hidden rounded-2xl border border-t-4 bg-white shadow-2xl dark:bg-stone-900 ${meta.accentBorderClass} ${
        win.pinned
          ? 'border-amber-400/80 ring-1 ring-amber-400/30 dark:border-amber-600/70'
          : 'border-stone-200 dark:border-stone-700'
      }`}
    >
      {/* Přetahovatelná hlavička okna (funguje myší i prstem) */}
      <header
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        className="flex cursor-grab touch-none select-none items-center justify-between gap-2 border-b border-stone-200 bg-stone-50/90 px-3 py-2 active:cursor-grabbing dark:border-stone-800 dark:bg-stone-950/70"
      >
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <GripHorizontal className="h-4 w-4 shrink-0 text-stone-400" />
          {card && (
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${
                card.type === 'note'
                  ? NOTE_SUBTYPE_META[getNoteSubtype(card.data)].badgeClass
                  : meta.badgeClass
              }`}
            >
              <CardTypeIcon
                type={card.type}
                monsterVariant={monsterVariant}
                noteSubtype={
                  card.type === 'note' ? getNoteSubtype(card.data) : undefined
                }
                className="h-3.5 w-3.5"
              />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-sm font-bold text-stone-900 dark:text-stone-100">
              {card ? card.title : 'Načítám kartu…'}
            </h2>
          </div>
          {win.pinned && (
            <span className="hidden rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-900/40 dark:text-amber-300 sm:inline">
              Připnuto
            </span>
          )}
        </div>

        {/* Ovládací tlačítka hlavičky (velké dotykové cíle pro tablet) */}
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => togglePin(win.windowId)}
            title={
              win.pinned
                ? 'Odepnout (zavře se kliknutím na scénář)'
                : 'Připnout na stůl (zůstane otevřené nad scénářem)'
            }
            className={`flex h-9 w-9 items-center justify-center rounded-lg transition ${
              win.pinned
                ? 'bg-amber-100 text-amber-800 hover:bg-amber-200 dark:bg-amber-900/50 dark:text-amber-300'
                : 'text-stone-500 hover:bg-stone-200/80 dark:text-stone-400 dark:hover:bg-stone-800'
            }`}
          >
            {win.pinned ? (
              <Pin className="h-4 w-4" />
            ) : (
              <PinOff className="h-4 w-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => toggleWindowSize(win.windowId)}
            title={isWide ? 'Zmenšit šířku okna' : 'Rozšířit okno'}
            className="hidden h-9 w-9 items-center justify-center rounded-lg text-stone-500 transition hover:bg-stone-200/80 dark:text-stone-400 dark:hover:bg-stone-800 sm:flex"
          >
            {isWide ? (
              <Minimize2 className="h-4 w-4" />
            ) : (
              <Maximize2 className="h-4 w-4" />
            )}
          </button>

          {card && (
            <Link
              to={`/cards/${card.id}`}
              state={{
                from: {
                  pathname: location.pathname,
                  label: activeSession
                    ? `Zpět na session ${activeSession.title}`
                    : 'Zpět na session',
                  canGoBack: true,
                },
              }}
              title="Otevřít celou kartu (detail / editace)"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-stone-500 transition hover:bg-stone-200/80 dark:text-stone-400 dark:hover:bg-stone-800"
            >
              <ExternalLink className="h-4 w-4" />
            </Link>
          )}

          <button
            type="button"
            onClick={() => closeWindow(win.windowId)}
            title="Zavřít okno (zůstane v proužku Na stole)"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-stone-500 transition hover:bg-red-50 hover:text-red-600 dark:text-stone-400 dark:hover:bg-red-950/50 dark:hover:text-red-400"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Scrollovatelný obsah karty (s křížovým otevíráním dalších plovoucích karet!) */}
      <div className="flex-1 overflow-y-auto p-4">
        {card === undefined ? (
          <div className="py-8 text-center text-xs text-stone-400">
            Načítám…
          </div>
        ) : !card ? (
          <div className="py-8 text-center text-xs text-stone-400">
            Karta byla smazána.
          </div>
        ) : (
          <CardRenderer
            card={card}
            compact
            onCardLinkClick={(targetCardId) => openCard(targetCardId)}
          />
        )}
      </div>
    </section>
  );
}

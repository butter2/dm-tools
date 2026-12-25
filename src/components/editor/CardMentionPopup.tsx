import { Plus } from 'lucide-react';
import type { Card } from '../../types/models';
import {
  CARD_TYPE_META,
  NOTE_SUBTYPE_META,
  getNoteSubtype,
  hasRoleplayContent,
  hasStatBlock,
} from '../cards/cardMeta';
import { CardTypeIcon } from '../cards/CardTypeIcon';

interface CardMentionPopupProps {
  rect: DOMRect | null;
  query: string;
  items: Card[];
  selectedIndex: number;
  campaignId?: string | null;
  onSelectCard: (card: Card) => void;
  onCreateNew: (initialTitle: string) => void;
}

export function CardMentionPopup({
  rect,
  query,
  items,
  selectedIndex,
  campaignId,
  onSelectCard,
  onCreateNew,
}: CardMentionPopupProps) {
  if (!rect) return null;

  const popupWidth = 320;
  const maxLeft = Math.max(8, window.innerWidth - popupWidth - 12);
  const left = Math.min(Math.max(8, rect.left), maxLeft);
  const spaceBelow = window.innerHeight - rect.bottom;
  const openAbove = spaceBelow < 260 && rect.top > 260;
  const top = openAbove ? Math.max(8, rect.top - 8) : rect.bottom + 6;

  return (
    <div
      style={{
        position: 'fixed',
        left,
        top,
        width: popupWidth,
        transform: openAbove ? 'translateY(-100%)' : undefined,
      }}
      className="z-50 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-2xl dark:border-stone-700 dark:bg-stone-900"
    >
      <div className="max-h-64 overflow-y-auto p-1.5">
        {items.map((card, idx) => {
          const meta = CARD_TYPE_META[card.type];
          const active = idx === selectedIndex;
          const isCampaignCard = Boolean(campaignId && card.campaignId === campaignId);
          const monsterVariant =
            card.type === 'creature' &&
            !hasRoleplayContent(card.data.roleplay) &&
            hasStatBlock(card.data);
          const noteSubtype =
            card.type === 'note' ? getNoteSubtype(card.data) : undefined;
          const badgeClass = noteSubtype
            ? NOTE_SUBTYPE_META[noteSubtype].badgeClass
            : meta.badgeClass;
          const typeLabel = noteSubtype
            ? NOTE_SUBTYPE_META[noteSubtype].label
            : meta.label;

          return (
            <button
              key={card.id}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onSelectCard(card);
              }}
              className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition ${
                active
                  ? 'bg-amber-50 text-amber-950 dark:bg-amber-900/40 dark:text-amber-100'
                  : 'text-stone-800 hover:bg-stone-100 dark:text-stone-200 dark:hover:bg-stone-800'
              }`}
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
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{card.title}</div>
                {card.aliases.length > 0 && (
                  <div className="truncate text-[11px] text-stone-400">
                    {card.aliases[0]}
                  </div>
                )}
              </div>
              <span className="shrink-0 rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-500 dark:bg-stone-800 dark:text-stone-400">
                {isCampaignCard ? 'Kampaň' : typeLabel}
              </span>
            </button>
          );
        })}

        {/* Vždy na konci: rychlé vytvoření nové karty za běhu */}
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            onCreateNew(query.trim());
          }}
          className={`mt-1 flex w-full items-center gap-2 rounded-lg border-t border-stone-100 px-2.5 py-2 text-left text-sm font-semibold transition dark:border-stone-800 ${
            selectedIndex === items.length
              ? 'bg-amber-50 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
              : 'text-amber-700 hover:bg-amber-50/70 dark:text-amber-400 dark:hover:bg-stone-800'
          }`}
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span className="truncate">
            {query.trim()
              ? `Vytvořit novou kartu „${query.trim()}“`
              : 'Vytvořit novou kartu…'}
          </span>
        </button>
      </div>
    </div>
  );
}

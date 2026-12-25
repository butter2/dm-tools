import { NodeViewWrapper, type NodeViewProps } from '@tiptap/react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../../db/database';
import type { CardType } from '../../../types/models';
import {
  CARD_TYPE_META,
  NOTE_SUBTYPE_META,
  getNoteSubtype,
  hasRoleplayContent,
  hasStatBlock,
} from '../../cards/cardMeta';
import { CardTypeIcon } from '../../cards/CardTypeIcon';

export function CardMentionNodeView({ node, editor, selected }: NodeViewProps) {
  const cardId = node.attrs.cardId as string | null;
  const fallbackType = (node.attrs.cardType as CardType | undefined) ?? 'note';
  const fallbackLabel = (node.attrs.fallbackLabel as string | undefined) ?? 'Karta';

  // Živě načítáme kartu z Dexie (undefined = načítá se, null = smazána)
  const card = useLiveQuery(
    async () => {
      if (!cardId) return null;
      const found = await db.cards.get(cardId);
      return found ?? null;
    },
    [cardId],
  );

  const isMissing = cardId !== null && card === null;
  const effectiveType: CardType = card?.type ?? fallbackType;
  const meta = CARD_TYPE_META[effectiveType] ?? CARD_TYPE_META.note;
  const label = card?.title ?? fallbackLabel;
  const monsterVariant =
    card?.type === 'creature' &&
    !hasRoleplayContent(card.data.roleplay) &&
    hasStatBlock(card.data);
  const noteSubtype =
    card?.type === 'note' ? getNoteSubtype(card.data) : undefined;
  const pillClass = noteSubtype
    ? NOTE_SUBTYPE_META[noteSubtype].pillClass
    : meta.pillClass;
  const typeLabel = noteSubtype
    ? NOTE_SUBTYPE_META[noteSubtype].label
    : meta.label;

  const storage = (
    editor.storage as unknown as {
      cardMention?: { onCardClick?: (id: string) => void };
    }
  ).cardMention;

  const handleClick = (e: React.MouseEvent) => {
    // V read-only (Play) režimu vždy klik otevírá kartu; v Edit režimu jen při Ctrl/Alt kliku nebo když je callback
    if (!cardId || !card) return;
    if (!editor.isEditable || e.ctrlKey || e.metaKey) {
      e.preventDefault();
      e.stopPropagation();
      storage?.onCardClick?.(cardId);
    }
  };

  return (
    <NodeViewWrapper as="span" className="inline-block align-baseline">
      <button
        type="button"
        onClick={handleClick}
        title={
          isMissing
            ? 'Tato karta byla smazána'
            : editor.isEditable
              ? `${typeLabel}: ${label} (Ctrl+klik pro otevření)`
              : `Otevřít kartu: ${label}`
        }
        className={`mx-0.5 inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[0.9em] font-semibold leading-snug transition select-none ${
          isMissing
            ? 'border-stone-300 bg-stone-100 text-stone-400 line-through dark:border-stone-700 dark:bg-stone-800'
            : pillClass
        } ${
          selected ? 'ring-2 ring-amber-500 ring-offset-1 dark:ring-offset-stone-900' : ''
        } ${!editor.isEditable && card ? 'cursor-pointer py-1 px-2.5 active:scale-[0.98]' : ''}`}
      >
        <CardTypeIcon
          type={effectiveType}
          monsterVariant={monsterVariant}
          noteSubtype={noteSubtype}
          className="h-3.5 w-3.5 shrink-0"
        />
        <span>{label}</span>
      </button>
    </NodeViewWrapper>
  );
}

import {
  BookOpen,
  BookText,
  Gem,
  Image as ImageIcon,
  MapPin,
  MessageSquareQuote,
  Skull,
  Sparkles,
  StickyNote,
  UserRound,
  Zap,
} from 'lucide-react';
import type { CardType, NoteSubtype } from '../../types/models';

export function CardTypeIcon({
  type,
  className = 'h-4 w-4',
  monsterVariant = false,
  noteSubtype,
}: {
  type: CardType;
  className?: string;
  monsterVariant?: boolean;
  noteSubtype?: NoteSubtype;
}) {
  switch (type) {
    case 'creature':
      return monsterVariant ? (
        <Skull className={className} />
      ) : (
        <UserRound className={className} />
      );
    case 'ability':
      return <Zap className={className} />;
    case 'location':
      return <MapPin className={className} />;
    case 'item':
      return <Gem className={className} />;
    case 'spell':
      return <Sparkles className={className} />;
    case 'rule':
      return <BookOpen className={className} />;
    case 'note':
      if (noteSubtype === 'speech') {
        return <MessageSquareQuote className={className} />;
      }
      if (noteSubtype === 'lore') {
        return <BookText className={className} />;
      }
      if (noteSubtype === 'image') {
        return <ImageIcon className={className} />;
      }
      return <StickyNote className={className} />;
  }
}

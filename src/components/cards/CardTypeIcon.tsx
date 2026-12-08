import {
  BookOpen,
  Gem,
  MapPin,
  Skull,
  Sparkles,
  StickyNote,
  UserRound,
  Zap,
} from 'lucide-react';
import type { CardType } from '../../types/models';

export function CardTypeIcon({
  type,
  className = 'h-4 w-4',
  monsterVariant = false,
}: {
  type: CardType;
  className?: string;
  monsterVariant?: boolean;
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
      return <StickyNote className={className} />;
  }
}

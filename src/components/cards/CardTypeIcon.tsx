import {
  BookOpen,
  Gem,
  MapPin,
  Skull,
  Sparkles,
  StickyNote,
  User,
} from 'lucide-react';
import type { CardType } from '../../types/models';

export function CardTypeIcon({
  type,
  className = 'h-4 w-4',
}: {
  type: CardType;
  className?: string;
}) {
  switch (type) {
    case 'monster':
      return <Skull className={className} />;
    case 'npc':
      return <User className={className} />;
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

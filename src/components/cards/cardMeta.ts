import type {
  Card,
  CardType,
  ItemData,
  LocationData,
  MonsterData,
  NoteData,
  NpcData,
  RichTextDoc,
  RuleData,
  SpellData,
} from '../../types/models';

export interface CardTypeMeta {
  type: CardType;
  label: string;
  pluralLabel: string;
  badgeClass: string;
  pillClass: string;
  accentBorderClass: string;
  dotClass: string;
}

export const CARD_TYPES: CardType[] = [
  'monster',
  'npc',
  'location',
  'item',
  'spell',
  'rule',
  'note',
];

export const CARD_TYPE_META: Record<CardType, CardTypeMeta> = {
  monster: {
    type: 'monster',
    label: 'Monster',
    pluralLabel: 'Monstra',
    badgeClass:
      'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300',
    pillClass:
      'bg-red-50 text-red-800 border-red-200 hover:bg-red-100 dark:bg-red-950/60 dark:text-red-200 dark:border-red-800/70',
    accentBorderClass: 'border-t-red-600 dark:border-t-red-500',
    dotClass: 'bg-red-500',
  },
  npc: {
    type: 'npc',
    label: 'NPC',
    pluralLabel: 'NPC',
    badgeClass:
      'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-300',
    pillClass:
      'bg-blue-50 text-blue-800 border-blue-200 hover:bg-blue-100 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800/70',
    accentBorderClass: 'border-t-blue-600 dark:border-t-blue-500',
    dotClass: 'bg-blue-500',
  },
  location: {
    type: 'location',
    label: 'Lokace',
    pluralLabel: 'Lokace',
    badgeClass:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300',
    pillClass:
      'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800/70',
    accentBorderClass: 'border-t-emerald-600 dark:border-t-emerald-500',
    dotClass: 'bg-emerald-500',
  },
  item: {
    type: 'item',
    label: 'Item',
    pluralLabel: 'Itemy',
    badgeClass:
      'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300',
    pillClass:
      'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-800/70',
    accentBorderClass: 'border-t-amber-600 dark:border-t-amber-500',
    dotClass: 'bg-amber-500',
  },
  spell: {
    type: 'spell',
    label: 'Spell',
    pluralLabel: 'Spelly',
    badgeClass:
      'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-300',
    pillClass:
      'bg-purple-50 text-purple-800 border-purple-200 hover:bg-purple-100 dark:bg-purple-950/60 dark:text-purple-200 dark:border-purple-800/70',
    accentBorderClass: 'border-t-purple-600 dark:border-t-purple-500',
    dotClass: 'bg-purple-500',
  },
  rule: {
    type: 'rule',
    label: 'Pravidlo',
    pluralLabel: 'Pravidla',
    badgeClass:
      'bg-stone-200 text-stone-800 dark:bg-stone-700/80 dark:text-stone-200',
    pillClass:
      'bg-stone-100 text-stone-800 border-stone-300 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200 dark:border-stone-700',
    accentBorderClass: 'border-t-stone-600 dark:border-t-stone-400',
    dotClass: 'bg-stone-500',
  },
  note: {
    type: 'note',
    label: 'Poznámka',
    pluralLabel: 'Poznámky',
    badgeClass:
      'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300',
    pillClass:
      'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100 dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-800/70',
    accentBorderClass: 'border-t-teal-600 dark:border-t-teal-500',
    dotClass: 'bg-teal-500',
  },
};

export const RULE_CATEGORIES: Array<{
  value: RuleData['category'];
  label: string;
}> = [
  { value: 'combat', label: 'Combat & Actions' },
  { value: 'condition', label: 'Condition' },
  { value: 'checks', label: 'Checks & DC' },
  { value: 'travel', label: 'Travel & Rest' },
  { value: 'economy', label: 'Economy & Prices' },
  { value: 'magic', label: 'Magic & Spellcasting' },
  { value: 'homebrew', label: 'Homebrew / House Rule' },
];

export const SPELL_SCHOOLS = [
  'Abjuration',
  'Conjuration',
  'Divination',
  'Enchantment',
  'Evocation',
  'Illusion',
  'Necromancy',
  'Transmutation',
];

export const CREATURE_SIZES = [
  'Tiny',
  'Small',
  'Medium',
  'Large',
  'Huge',
  'Gargantuan',
];

export const ITEM_RARITIES = [
  'Common',
  'Uncommon',
  'Rare',
  'Very Rare',
  'Legendary',
  'Artifact',
  'Varies',
];

export function formatAbilityModifier(score: number): string {
  const mod = Math.floor((score - 10) / 2);
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

export function formatSpellLevel(level: number, school: string): string {
  if (level === 0) return `${school} cantrip`;
  const suffix =
    level === 1 ? '1st' : level === 2 ? '2nd' : level === 3 ? '3rd' : `${level}th`;
  return `${suffix}-level ${school}`;
}

export function normalizeSearchText(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function extractPlainTextFromRichDoc(doc: RichTextDoc | undefined): string {
  if (!doc) return '';
  const parts: string[] = [];

  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return;
    const rec = node as Record<string, unknown>;
    if (typeof rec.text === 'string') {
      parts.push(rec.text);
    }
    if (rec.type === 'cardMention' && rec.attrs && typeof rec.attrs === 'object') {
      const attrs = rec.attrs as Record<string, unknown>;
      if (typeof attrs.fallbackLabel === 'string') {
        parts.push(attrs.fallbackLabel);
      }
    }
    if (Array.isArray(rec.content)) {
      for (const child of rec.content) {
        walk(child);
      }
      if (
        rec.type === 'paragraph' ||
        rec.type === 'heading' ||
        rec.type === 'listItem' ||
        rec.type === 'taskItem'
      ) {
        parts.push('\n');
      }
    }
  };

  walk(doc);
  return parts.join('').replace(/\n{3,}/g, '\n\n').trim();
}

export function createDefaultCardData(type: 'monster'): MonsterData;
export function createDefaultCardData(type: 'spell'): SpellData;
export function createDefaultCardData(type: 'npc'): NpcData;
export function createDefaultCardData(type: 'location'): LocationData;
export function createDefaultCardData(type: 'item'): ItemData;
export function createDefaultCardData(type: 'rule'): RuleData;
export function createDefaultCardData(type: 'note'): NoteData;
export function createDefaultCardData(type: CardType): Card['data'];
export function createDefaultCardData(type: CardType): Card['data'] {
  switch (type) {
    case 'monster':
      return {
        size: 'Medium',
        creatureType: 'Humanoid',
        alignment: 'neutral',
        ac: '12',
        hp: '11 (2d8 + 2)',
        maxHpNumeric: 11,
        speed: '30 ft.',
        abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
        senses: 'passive Perception 10',
        languages: 'Common',
        cr: '1/4 (50 XP)',
        traits: [],
        actions: [],
        bonusActions: [],
        reactions: [],
        legendaryActions: [],
      };
    case 'spell':
      return {
        level: 1,
        school: 'Evocation',
        castingTime: '1 action',
        range: '60 feet',
        components: 'V, S',
        duration: 'Instantaneous',
        concentration: false,
        ritual: false,
        classes: [],
      };
    case 'npc':
      return {
        role: '',
        race: '',
        locationLabel: '',
        appearance: '',
        motivation: '',
        secret: '',
      };
    case 'location':
      return {
        region: '',
        readAloud: '',
        secretsAndTraps: '',
      };
    case 'item':
      return {
        category: 'Adventuring Gear',
        rarity: '',
        attunement: false,
        cost: '',
        weight: '',
        properties: '',
      };
    case 'rule':
      return {
        category: 'combat',
      };
    case 'note':
      return {
        category: 'Lore',
      };
  }
}

export function buildCardPlainText(card: Card): string {
  const chunks: string[] = [
    card.title,
    ...card.aliases,
    ...card.tags,
    card.summary ?? '',
    extractPlainTextFromRichDoc(card.body),
  ];

  switch (card.type) {
    case 'monster': {
      const d = card.data;
      chunks.push(
        d.size,
        d.creatureType,
        d.cr,
        d.senses ?? '',
        d.languages ?? '',
        ...d.traits.map((e) => `${e.name} ${e.description}`),
        ...d.actions.map((e) => `${e.name} ${e.description}`),
        ...(d.bonusActions ?? []).map((e) => `${e.name} ${e.description}`),
        ...(d.reactions ?? []).map((e) => `${e.name} ${e.description}`),
        ...(d.legendaryActions ?? []).map((e) => `${e.name} ${e.description}`),
      );
      break;
    }
    case 'spell': {
      const d = card.data;
      chunks.push(
        d.school,
        d.castingTime,
        d.range,
        d.components,
        d.duration,
        ...(d.classes ?? []),
        d.higherLevels ?? '',
      );
      break;
    }
    case 'npc': {
      const d = card.data;
      chunks.push(
        d.role ?? '',
        d.race ?? '',
        d.locationLabel ?? '',
        d.appearance ?? '',
        d.motivation ?? '',
        d.secret ?? '',
      );
      break;
    }
    case 'location': {
      const d = card.data;
      chunks.push(d.region ?? '', d.readAloud ?? '', d.secretsAndTraps ?? '');
      break;
    }
    case 'item': {
      const d = card.data;
      chunks.push(
        d.category ?? '',
        d.rarity ?? '',
        d.cost ?? '',
        d.properties ?? '',
      );
      break;
    }
    case 'rule': {
      const d = card.data;
      chunks.push(d.category);
      if (d.quickTable) {
        chunks.push(
          ...d.quickTable.headers,
          ...d.quickTable.rows.flat(),
        );
      }
      break;
    }
    case 'note': {
      chunks.push(card.data.category ?? '');
      break;
    }
  }

  return chunks.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

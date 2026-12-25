import type {
  AbilityData,
  AbilityScoreKey,
  ActionSlot,
  AttackAbility,
  AttackKind,
  Card,
  CardType,
  CombatAttackBlock,
  CombatEffect,
  CombatSaveBlock,
  ConditionName,
  CreatureData,
  DamageOrHealTrigger,
  ItemData,
  LocationData,
  NoteData,
  NoteSubtype,
  RichTextDoc,
  RoleplaySection,
  RuleData,
  SpellData,
  StatBlockData,
} from '../../types/models';
import { formatSigned, getAbilityModifier } from '../../services/dndMath';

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
  'creature',
  'ability',
  'item',
  'spell',
  'location',
  'rule',
  'note',
];

export const CARD_TYPE_META: Record<CardType, CardTypeMeta> = {
  creature: {
    type: 'creature',
    label: 'Postava / Tvor',
    pluralLabel: 'Postavy & Tvorové',
    badgeClass:
      'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300',
    pillClass:
      'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800/70',
    accentBorderClass: 'border-t-rose-600 dark:border-t-rose-500',
    dotClass: 'bg-rose-500',
  },
  ability: {
    type: 'ability',
    label: 'Schopnost / Akce',
    pluralLabel: 'Schopnosti & Akce',
    badgeClass:
      'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300',
    pillClass:
      'bg-orange-50 text-orange-800 border-orange-200 hover:bg-orange-100 dark:bg-orange-950/60 dark:text-orange-200 dark:border-orange-800/70',
    accentBorderClass: 'border-t-orange-600 dark:border-t-orange-500',
    dotClass: 'bg-orange-500',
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

export const NOTE_SUBTYPES: NoteSubtype[] = ['note', 'speech', 'lore', 'image'];

export const NOTE_SUBTYPE_META: Record<
  NoteSubtype,
  {
    label: string;
    description: string;
    badgeClass: string;
    pillClass: string;
  }
> = {
  note: {
    label: 'Poznámka',
    description: 'Obecná poznámka, quest, frakce nebo stopa',
    badgeClass:
      'bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300',
    pillClass:
      'bg-teal-50 text-teal-800 border-teal-200 hover:bg-teal-100 dark:bg-teal-950/60 dark:text-teal-200 dark:border-teal-800/70',
  },
  speech: {
    label: 'Proslov',
    description: 'Text k přečtení nahlas napojený na konkrétní NPC',
    badgeClass:
      'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-300',
    pillClass:
      'bg-sky-50 text-sky-800 border-sky-200 hover:bg-sky-100 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-800/70',
  },
  lore: {
    label: 'Lore',
    description: 'Historie, pověst nebo znalost sdílená více prvky',
    badgeClass:
      'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-300',
    pillClass:
      'bg-indigo-50 text-indigo-800 border-indigo-200 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:text-indigo-200 dark:border-indigo-800/70',
  },
  image: {
    label: 'Obrázek / Mapa',
    description: 'Samostatná mapa, půdorys či handout připojený k jiné kartě',
    badgeClass:
      'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/40 dark:text-cyan-300',
    pillClass:
      'bg-cyan-50 text-cyan-800 border-cyan-200 hover:bg-cyan-100 dark:bg-cyan-950/60 dark:text-cyan-200 dark:border-cyan-800/70',
  },
};

export function getNoteSubtype(data?: NoteData): NoteSubtype {
  return data?.subtype ?? 'note';
}

export const ACTION_SLOTS: Array<{
  value: ActionSlot;
  label: string;
  sectionTitle: string;
}> = [
  { value: 'trait', label: 'Trait / Pasivní schopnost', sectionTitle: 'Traits' },
  { value: 'action', label: 'Action', sectionTitle: 'Actions' },
  { value: 'bonus-action', label: 'Bonus Action', sectionTitle: 'Bonus Actions' },
  { value: 'reaction', label: 'Reaction', sectionTitle: 'Reactions' },
  {
    value: 'legendary',
    label: 'Legendary Action',
    sectionTitle: 'Legendary Actions',
  },
];

export const ABILITY_SCORES: Array<{ value: AbilityScoreKey; label: string }> = [
  { value: 'str', label: 'STR' },
  { value: 'dex', label: 'DEX' },
  { value: 'con', label: 'CON' },
  { value: 'int', label: 'INT' },
  { value: 'wis', label: 'WIS' },
  { value: 'cha', label: 'CHA' },
];

export const ATTACK_ABILITY_OPTIONS: Array<{
  value: AttackAbility;
  label: string;
}> = [
  { value: 'str', label: 'STR' },
  { value: 'dex', label: 'DEX' },
  { value: 'finesse', label: 'Finesse (vyšší ze STR / DEX)' },
  { value: 'spellcasting', label: 'Spellcasting Ability postavy' },
  { value: 'con', label: 'CON' },
  { value: 'int', label: 'INT' },
  { value: 'wis', label: 'WIS' },
  { value: 'cha', label: 'CHA' },
];

export const ATTACK_KINDS: Array<{ value: AttackKind; label: string }> = [
  { value: 'melee-weapon', label: 'Melee Weapon' },
  { value: 'ranged-weapon', label: 'Ranged Weapon' },
  { value: 'melee-spell', label: 'Melee Spell' },
  { value: 'ranged-spell', label: 'Ranged Spell' },
];

export const DAMAGE_AND_HEAL_TYPES = [
  'slashing',
  'piercing',
  'bludgeoning',
  'fire',
  'cold',
  'lightning',
  'acid',
  'poison',
  'necrotic',
  'radiant',
  'force',
  'psychic',
  'thunder',
  'healing',
];

export const DAMAGE_TRIGGERS: Array<{
  value: DamageOrHealTrigger;
  label: string;
}> = [
  { value: 'on-hit', label: 'Při zásahu (on hit)' },
  { value: 'on-failed-save', label: 'Při neúspěšném savu' },
  { value: 'always', label: 'Vždy / automaticky' },
  { value: 'versatile-2h', label: 'Obouručně (Versatile 2H)' },
];

export const DND_CONDITIONS: ConditionName[] = [
  'Blinded',
  'Charmed',
  'Deafened',
  'Exhaustion',
  'Frightened',
  'Grappled',
  'Incapacitated',
  'Invisible',
  'Paralyzed',
  'Petrified',
  'Poisoned',
  'Prone',
  'Restrained',
  'Stunned',
  'Unconscious',
];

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
  return formatSigned(getAbilityModifier(score));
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

export function hasRoleplayContent(rp?: RoleplaySection): boolean {
  if (!rp) return false;
  return Boolean(
    rp.role?.trim() ||
      rp.race?.trim() ||
      rp.appearance?.trim() ||
      rp.motivation?.trim() ||
      rp.secret?.trim(),
  );
}

export function hasStatBlock(data: CreatureData): boolean {
  return (
    (data.statBlockMode === 'inline' && Boolean(data.statBlock)) ||
    (data.statBlockMode === 'template' && Boolean(data.statBlockTemplateId))
  );
}

export function createDefaultStatBlock(): StatBlockData {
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
  };
}

export function createDefaultRoleplay(): RoleplaySection {
  return {
    role: '',
    race: '',
    appearance: '',
    motivation: '',
    secret: '',
  };
}

export function createEmptyCombatEffect(): CombatEffect {
  return {
    reachOrRange: '',
    areaOfEffect: '',
    damageOrHeal: [],
    conditions: [],
  };
}

export function createDefaultAttackBlock(
  preset: 'weapon' | 'spell' = 'weapon',
): CombatAttackBlock {
  if (preset === 'spell') {
    return {
      kind: 'ranged-spell',
      mode: 'auto',
      ability: 'spellcasting',
      magicBonus: 0,
    };
  }
  return {
    kind: 'melee-weapon',
    mode: 'auto',
    ability: 'str',
    magicBonus: 0,
  };
}

export function createDefaultSaveBlock(
  preset: 'spell' | 'ability' = 'ability',
): CombatSaveBlock {
  return {
    targetSave: 'dex',
    onSuccess: 'half',
    dcMode: 'auto',
    dcAbility: preset === 'spell' ? 'spellcasting' : 'con',
  };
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
        rec.type === 'taskItem' ||
        rec.type === 'tableRow'
      ) {
        parts.push('\n');
      } else if (rec.type === 'tableCell' || rec.type === 'tableHeader') {
        parts.push(' ');
      }
    }
  };

  walk(doc);
  return parts.join('').replace(/\n{3,}/g, '\n\n').trim();
}

export function createDefaultCardData(type: 'creature'): CreatureData;
export function createDefaultCardData(type: 'ability'): AbilityData;
export function createDefaultCardData(type: 'item'): ItemData;
export function createDefaultCardData(type: 'spell'): SpellData;
export function createDefaultCardData(type: 'location'): LocationData;
export function createDefaultCardData(type: 'rule'): RuleData;
export function createDefaultCardData(type: 'note'): NoteData;
export function createDefaultCardData(type: CardType): Card['data'];
export function createDefaultCardData(type: CardType): Card['data'] {
  switch (type) {
    case 'creature':
      return {
        roleplay: createDefaultRoleplay(),
        statBlockMode: 'none',
        locationCardIds: [],
        itemCardIds: [],
        abilityCardIds: [],
        spellCardIds: [],
      };
    case 'ability':
      return {
        slot: 'action',
        usage: '',
        effect: createEmptyCombatEffect(),
      };
    case 'item':
      return {
        category: 'Weapon',
        rarity: '',
        attunement: false,
        cost: '',
        weight: '',
        properties: '',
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
        effect: createEmptyCombatEffect(),
      };
    case 'location':
      return {
        region: '',
        readAloud: '',
        secretsAndTraps: '',
        creatureCardIds: [],
        itemCardIds: [],
      };
    case 'rule':
      return {
        category: 'combat',
      };
    case 'note':
      return {
        subtype: 'note',
        category: '',
      };
  }
}

function collectCombatEffectText(effect?: CombatEffect): string[] {
  if (!effect) return [];
  return [
    effect.reachOrRange ?? '',
    effect.areaOfEffect ?? '',
    effect.save ? `${effect.save.targetSave} save` : '',
    ...effect.damageOrHeal.map((d) => `${d.dice} ${d.type}`),
    ...effect.conditions,
  ];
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
    case 'creature': {
      const rp = card.data.roleplay;
      if (rp) {
        chunks.push(
          rp.role ?? '',
          rp.race ?? '',
          rp.appearance ?? '',
          rp.motivation ?? '',
          rp.secret ?? '',
        );
      }
      const sb = card.data.statBlock;
      if (card.data.statBlockMode === 'inline' && sb) {
        chunks.push(
          sb.size,
          sb.creatureType,
          sb.cr,
          sb.senses ?? '',
          sb.languages ?? '',
        );
      }
      break;
    }
    case 'ability': {
      chunks.push(card.data.slot, card.data.usage ?? '');
      chunks.push(...collectCombatEffectText(card.data.effect));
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
        ...collectCombatEffectText(d.effect),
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
        ...collectCombatEffectText(d.effect),
      );
      break;
    }
    case 'rule': {
      const d = card.data;
      chunks.push(d.category);
      if (d.quickTable) {
        chunks.push(...d.quickTable.headers, ...d.quickTable.rows.flat());
      }
      break;
    }
    case 'note': {
      const st = getNoteSubtype(card.data);
      chunks.push(
        NOTE_SUBTYPE_META[st].label,
        card.data.category ?? '',
        card.data.deliveryNote ?? '',
      );
      break;
    }
  }

  return chunks.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
}

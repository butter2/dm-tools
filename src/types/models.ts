export type Ruleset = '5e-2014' | '5e-2024';

export type CardType =
  | 'creature'
  | 'location'
  | 'item'
  | 'spell'
  | 'rule'
  | 'note';

/** TipTap / ProseMirror JSON document */
export type RichTextDoc = Record<string, unknown>;

export interface Campaign {
  id: string;
  name: string;
  kind: 'campaign' | 'oneshot';
  ruleset: Ruleset;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Session {
  id: string;
  campaignId: string;
  title: string;
  order: number;
  content: RichTextDoc;
  plainText: string;
  summary?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CombatantInstance {
  instanceId: string;
  cardId?: string;
  name: string;
  kind: 'monster' | 'pc' | 'npc';
  initiative: number;
  maxHp: number;
  currentHp: number;
  tempHp: number;
  ac: number;
  conditions: string[];
  concentratingOn?: string;
  notes?: string;
}

export interface CombatState {
  round: number;
  activeTurnIndex: number;
  combatants: CombatantInstance[];
}

export interface SessionRuntimeState {
  sessionId: string;
  activeTrayCardIds: string[];
  scratchpad: string;
  combat?: CombatState | null;
  updatedAt: string;
}

export type AttackKind =
  | 'melee-weapon'
  | 'ranged-weapon'
  | 'melee-spell'
  | 'ranged-spell';

export interface AttackSpec {
  kind: AttackKind;
  toHit: string;
  reachOrRange: string;
  damage: string;
  damageType: string;
  extraDamage?: string;
}

export interface NamedEntry {
  name: string;
  description: string;
  attack?: AttackSpec;
}

export interface StatBlockData {
  size: string;
  creatureType: string;
  alignment?: string;
  ac: string;
  hp: string;
  maxHpNumeric?: number;
  speed: string;
  abilities: {
    str: number;
    dex: number;
    con: number;
    int: number;
    wis: number;
    cha: number;
  };
  savingThrows?: string;
  skills?: string;
  vulnerabilities?: string;
  resistances?: string;
  immunities?: string;
  conditionImmunities?: string;
  senses?: string;
  languages?: string;
  cr: string;
  traits: NamedEntry[];
  actions: NamedEntry[];
  bonusActions?: NamedEntry[];
  reactions?: NamedEntry[];
  legendaryActions?: NamedEntry[];
}

export interface RoleplaySection {
  role?: string;
  race?: string;
  appearance?: string;
  motivation?: string;
  secret?: string;
}

export type StatBlockMode = 'none' | 'inline' | 'template';

/**
 * Sjednocená karta Postavy / Tvora (NPC i Monster).
 * Každá sekce je volitelná, navíc podporuje přímé vazby na Lokace, Itemy a Spelly.
 */
export interface CreatureData {
  roleplay?: RoleplaySection;
  statBlockMode: StatBlockMode;
  statBlock?: StatBlockData;
  statBlockTemplateId?: string;
  locationCardIds?: string[];
  itemCardIds?: string[];
  spellCardIds?: string[];
}

export interface SpellData {
  level: number;
  school: string;
  castingTime: string;
  range: string;
  components: string;
  duration: string;
  concentration: boolean;
  ritual: boolean;
  classes?: string[];
  higherLevels?: string;
}

export interface LocationData {
  region?: string;
  readAloud?: string;
  secretsAndTraps?: string;
  creatureCardIds?: string[];
  itemCardIds?: string[];
}

export interface ItemData {
  category?: string;
  rarity?: string;
  attunement?: boolean;
  cost?: string;
  weight?: string;
  properties?: string;
}

export interface RuleData {
  category:
    | 'combat'
    | 'condition'
    | 'checks'
    | 'travel'
    | 'economy'
    | 'magic'
    | 'homebrew';
  quickTable?: {
    headers: string[];
    rows: string[][];
  };
}

export interface NoteData {
  category?: string;
}

export interface BaseCard {
  id: string;
  type: CardType;
  title: string;
  aliases: string[];
  tags: string[];
  scope: 'global' | 'campaign';
  campaignId: string | null;
  ruleset: Ruleset | 'any';
  rulePackId: string | null;
  sourceCardId?: string;
  isSystem?: boolean;
  summary?: string;
  body: RichTextDoc;
  plainText: string;
  createdAt: string;
  updatedAt: string;
}

export type Card =
  | (BaseCard & { type: 'creature'; data: CreatureData })
  | (BaseCard & { type: 'spell'; data: SpellData })
  | (BaseCard & { type: 'location'; data: LocationData })
  | (BaseCard & { type: 'item'; data: ItemData })
  | (BaseCard & { type: 'rule'; data: RuleData })
  | (BaseCard & { type: 'note'; data: NoteData });

export interface DmScreenPin {
  id: string;
  cardId: string;
  order: number;
  size: 'compact' | 'wide';
  group?: string;
}

export interface RulePack {
  id: string;
  name: string;
  ruleset: Ruleset;
  version: string;
  cardCount: number;
  importedAt: string;
}

export interface AppSettings {
  theme: 'light' | 'dark' | 'system';
  wakeLockMode: 'off' | 'session-only' | 'always';
  scriptFontSize: 'sm' | 'md' | 'lg';
  defaultRuleset: Ruleset;
}

export interface BackupFile {
  schemaVersion: 2;
  exportedAt: string;
  scope: 'full' | 'campaign' | 'rule-pack';
  campaigns: Campaign[];
  sessions: Session[];
  sessionRuntime: SessionRuntimeState[];
  cards: Card[];
  dmScreenPins: DmScreenPin[];
}

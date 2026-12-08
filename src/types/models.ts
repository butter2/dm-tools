export type Ruleset = '5e-2014' | '5e-2024';

export type CardType =
  | 'creature'
  | 'ability'
  | 'item'
  | 'spell'
  | 'location'
  | 'rule'
  | 'note';

export type AbilityScoreKey = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';
export type AttackAbility = AbilityScoreKey | 'finesse' | 'spellcasting';
export type ActionSlot =
  | 'trait'
  | 'action'
  | 'bonus-action'
  | 'reaction'
  | 'legendary';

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

/**
 * Čisté jádro statistik Postavy / Tvora.
 * Veškeré útoky, akce, reakce, traity a kouzla se skládají z připojených karet
 * (Itemy se zbraní, Schopnosti / Akce, Spelly) a automaticky se přepočítávají.
 */
export interface StatBlockData {
  size: string;
  creatureType: string;
  alignment?: string;
  ac: string;
  hp: string;
  maxHpNumeric?: number;
  speed: string;
  abilities: Record<AbilityScoreKey, number>;
  cr: string;
  proficiencyBonus?: number;
  spellcastingAbility?: 'int' | 'wis' | 'cha';
  savingThrows?: string;
  skills?: string;
  vulnerabilities?: string;
  resistances?: string;
  immunities?: string;
  conditionImmunities?: string;
  senses?: string;
  languages?: string;
}

export interface RoleplaySection {
  role?: string;
  race?: string;
  appearance?: string;
  motivation?: string;
  secret?: string;
}

export type StatBlockMode = 'none' | 'inline' | 'template';

export interface CreatureData {
  roleplay?: RoleplaySection;
  statBlockMode: StatBlockMode;
  statBlock?: StatBlockData;
  statBlockTemplateId?: string;
  locationCardIds?: string[];
  itemCardIds?: string[];
  abilityCardIds?: string[];
  spellCardIds?: string[];
}

export type AbilityMechanicKind = 'none' | 'attack' | 'save';

export interface AbilityAttackSpec {
  kind: 'melee-weapon' | 'ranged-weapon' | 'melee-spell' | 'ranged-spell';
  ability: AttackAbility;
  reachOrRange: string;
  damageDice: string;
  damageType: string;
  bonus?: number;
  extraDamage?: string;
  addAbilityModToDamage?: boolean;
  fixedToHit?: number;
}

export interface AbilitySaveSpec {
  dcAbility: AttackAbility;
  targetSave: AbilityScoreKey;
  damageDice?: string;
  damageType?: string;
  halfOnSuccess?: boolean;
  fixedDc?: number;
}

/**
 * Karta Schopnosti / Akce (Claws, Bite, Multiattack, Pack Tactics, Nimble Escape,
 * Parry, Fire Breath, Legendary Resistance…).
 */
export interface AbilityData {
  slot: ActionSlot;
  usage?: string;
  mechanic: AbilityMechanicKind;
  attack?: AbilityAttackSpec;
  save?: AbilitySaveSpec;
}

export interface WeaponProfile {
  attackKind: 'melee-weapon' | 'ranged-weapon';
  ability: 'str' | 'dex' | 'finesse';
  damageDice: string;
  damageType: string;
  versatileDice?: string;
  reachOrRange: string;
  magicBonus?: number;
  extraDamage?: string;
  addAbilityModToDamage?: boolean;
}

export interface ItemData {
  category?: string;
  rarity?: string;
  attunement?: boolean;
  cost?: string;
  weight?: string;
  properties?: string;
  weapon?: WeaponProfile;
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
  | (BaseCard & { type: 'ability'; data: AbilityData })
  | (BaseCard & { type: 'item'; data: ItemData })
  | (BaseCard & { type: 'spell'; data: SpellData })
  | (BaseCard & { type: 'location'; data: LocationData })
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
  schemaVersion: 3;
  exportedAt: string;
  scope: 'full' | 'campaign' | 'rule-pack';
  campaigns: Campaign[];
  sessions: Session[];
  sessionRuntime: SessionRuntimeState[];
  cards: Card[];
  dmScreenPins: DmScreenPin[];
}

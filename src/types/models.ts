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

export type AttackKind =
  | 'melee-weapon'
  | 'ranged-weapon'
  | 'melee-spell'
  | 'ranged-spell';

export type DamageOrHealTrigger =
  | 'always'
  | 'on-hit'
  | 'on-failed-save'
  | 'versatile-2h';

export type ConditionName =
  | 'Blinded'
  | 'Charmed'
  | 'Deafened'
  | 'Exhaustion'
  | 'Frightened'
  | 'Grappled'
  | 'Incapacitated'
  | 'Invisible'
  | 'Paralyzed'
  | 'Petrified'
  | 'Poisoned'
  | 'Prone'
  | 'Restrained'
  | 'Stunned'
  | 'Unconscious';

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
 * Společný, stavebnicový blok bojové mechaniky sdílený mezi Itemem, Spellem
 * a Schopností/Akcí. Všechny části jsou volitelné a libovolně kombinovatelné
 * (např. Attack Roll + Saving Throw + vícero Damage řádků + Conditions).
 */
export interface CombatAttackBlock {
  kind: AttackKind;
  mode: 'auto' | 'fixed';
  /** Použito při mode === 'auto' (STR, DEX, Finesse, Spellcasting…) */
  ability: AttackAbility;
  /** Použito při mode === 'auto' u magických zbraní (+1/+2/+3) */
  magicBonus?: number;
  /** Použito při mode === 'fixed' (pevný To Hit bez přepočtu, např. +7) */
  fixedToHit?: number;
}

export interface CombatSaveBlock {
  targetSave: AbilityScoreKey;
  onSuccess: 'half' | 'none';
  dcMode: 'auto' | 'fixed';
  /** Použito při dcMode === 'auto' (8 + PB + mod) */
  dcAbility: AttackAbility;
  /** Použito při dcMode === 'fixed' (např. DC 15) */
  fixedDc?: number;
}

export interface DamageOrHealEntry {
  dice: string;              // Např. "1d8", "8d6", "2d4 + 2"
  type: string;              // Damage type ("fire", "slashing"…) nebo "healing"
  addAbilityMod?: boolean;   // Přičíst modifikátor atributu postavy (a magicBonus)
  abilityOverride?: AttackAbility; // Volitelné: pokud není zapnutý Attack Roll (např. Cure Wounds = spellcasting)
  trigger?: DamageOrHealTrigger;
}

export interface CombatEffect {
  reachOrRange?: string;     // Např. "5 ft.", "80/320 ft.", "120 ft."
  areaOfEffect?: string;     // Např. "20 ft. sphere", "60 ft. cone", "30 ft. line"
  attack?: CombatAttackBlock;
  save?: CombatSaveBlock;
  damageOrHeal: DamageOrHealEntry[];
  conditions: ConditionName[];
}

/**
 * Čisté jádro statistik Postavy / Tvora.
 * Útoky, akce, reakce, traity a kouzla se skládají z připojených karet.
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
  spellSlots?: Record<string, number>;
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

/**
 * Karta Schopnosti / Akce (vrozené útoky a schopnosti tvora: Claws, Bite,
 * Fire Breath, Frightful Presence, Multiattack, Pack Tactics, Parry…).
 */
export interface AbilityData {
  slot: ActionSlot;
  usage?: string;            // "Recharge 5–6", "3/Day", "1/Short Rest"…
  effect?: CombatEffect;
}

/**
 * Karta Itemu (fyzický předmět: zbraně, zbroje, lektvary, magické předměty).
 */
export interface ItemData {
  category?: string;
  rarity?: string;
  attunement?: boolean;
  cost?: string;
  weight?: string;
  properties?: string;
  /** Volitelný bojový efekt (zbraň, lektvar, hůlka…) */
  effect?: CombatEffect;
}

/**
 * Karta Spellu (kouzlo s Levelem, Školou, Casting Time, Komponenty a bojovým efektem).
 */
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
  effect?: CombatEffect;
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

export type NoteSubtype = 'note' | 'speech' | 'lore' | 'image';

export interface NoteData {
  subtype?: NoteSubtype;
  category?: string;
  /** Pro subtype === 'speech': mluvčí (karta Postavy / Tvora) */
  speakerCardId?: string;
  /** Pro subtype === 'speech': krátká DM poznámka k přednesu (tón hlasu, situace) */
  deliveryNote?: string;
  /** Pro subtype === 'lore': související karty (lokace, itemy, NPC, lore…) */
  relatedCardIds?: string[];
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
  /** Skryje dílčí SRD schopnosti monster z hlavního katalogu a @ našeptávače */
  hiddenInCatalog?: boolean;
  /** Reference na hlavní obrázek karty v tabulce `media` */
  imageId?: string;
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

export interface MediaAsset {
  id: string;
  /** Komprimovaný obrázek jako data URL (WebP / JPEG) */
  dataUrl: string;
  mimeType: string;
  width: number;
  height: number;
  sizeBytes: number;
  fileName?: string;
  createdAt: string;
}

export interface BackupFile {
  schemaVersion: 4;
  exportedAt: string;
  appVersion?: string;
  scope: 'full' | 'campaign' | 'rule-pack';
  includesSystemCards?: boolean;
  campaigns: Campaign[];
  sessions: Session[];
  sessionRuntime: SessionRuntimeState[];
  cards: Card[];
  dmScreenPins: DmScreenPin[];
  rulePacks?: RulePack[];
  media?: MediaAsset[];
  settings?: AppSettings;
}

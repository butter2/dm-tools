# DM Tools — Datový model a technická architektura

Tento dokument převádí učesaný koncept z [02-koncept-a-vize.md](02-koncept-a-vize.md) do konkrétního technického návrhu pro **MVP (Fáze 1)** s čistou připraveností na **Fázi 2 (Combat režim)** a **Fázi 3 (Google Drive sync, Party Bar)**.

---

## 1. Doporučený technologický stack

Stack je zvolený pro maximální rychlost vývoje, spolehlivý offline provoz na tabletu a minimální složitost údržby:

| Vrstva | Technologie | Proč právě tohle |
| :--- | :--- | :--- |
| **Core** | React 19 + TypeScript + Vite | Rychlý build, silné typování pro 5e datové struktury |
| **PWA / Offline** | `vite-plugin-pwa` (Workbox) | Automatické kešování aplikace pro 100% offline běh na tabletu |
| **Styling & UI** | Tailwind CSS + Lucide React (ikony) | Rychlé a čisté stylování desktop/tablet layoutu, přepínatelný **světlý (papírový) i tmavý režim**, konzistentní ikony typů karet |
| **Routing** | React Router v7 (HashRouter nebo BrowserRouter) | Čisté vrstvy obrazovek (`/campaigns`, `/cards`, `/cards/:id/edit`, `/sessions/:id`, `/sessions/:id/edit`) |
| **Lokální DB** | IndexedDB přes **Dexie.js** (+ `dexie-react-hooks`) | Reaktivní dotazy (`useLiveQuery`), okamžitá odezva bez backendu, ukládání velkých SRD balíčků |
| **Editor** | **TipTap** (ProseMirror) | WYSIWYG ve stylu Google Docs, vlastní inline uzel pro `@pilulky`, uzamykatelný Play režim (`editable: false`) |
| **UI State** | **Zustand** | Lehký globální stav pro plovoucí okna, otevřený DM Screen, vyhledávací modal a budoucí Combat režim |
| **Export / Import** | Čistý JSON (`.dmtools.json`) s `schemaVersion` | Jednoduché uložení a přenos přes Google Disk bez potřeby serveru |

---

## 2. Architektura vrstev obrazovek a navigace

Aplikace má **trvalý vnější rámec (App Shell)**, který je přítomný na každé obrazovce — už na seznamu kampaní lze okamžitě vyhledávat, otevřít DM Screen nebo přejít do seznamu karet (pravidla, spelly, bestiář).

Stejně jako mají svůj seznam a editor **Kampaně & Sessions**, mají vlastní plnohodnotný seznam, detail i **vlastní editor také Karty** (včetně pravidel a spellů). **Plovoucí karty (`FloatingCardLayer`)** jsou navázané čistě na obrazovku hraní konkrétní session (DM stůl), kde dávají největší smysl nad rozloženým scénářem.

```
AppShell (vždy viditelný)
├── Top Action Bar
│   ├── [☰] Vysouvací levá navigace (Kampaně, Karty & Pravidla, ⚙️ Nastavení)
│   ├── Breadcrumb / Aktuální kontext (např. „Kampaně › Stíny nad Mlýnem › Session 2“)
│   ├── [🔍 Hledat…] (Ctrl+K — karty, dřívější sessions, pravidla)
│   ├── [🛡️ DM Screen] (nástěnka připnutých oblíbených pravidel)
│   └── [(Fáze 2) ⚔️ Combat] (přepne hlavní plochu na celoobrazovkový Combat režim)
│
├── Main Viewport (podle aktivní routy)
│   ├── /                         → Seznam kampaní & oneshotů
│   ├── /campaigns/:campaignId    → Detail kampaně: Seznam sessions (klik = Play, ✏️ = Edit)
│   │                               + záložka „Karty kampaně“ (klik = detail, ✏️ = editor)
│   ├── /sessions/:sessionId      → Session PLAY view (DM stůl: „Papír“ + pravý proužek
│   │                               „Na stole“ + FloatingCardLayer jen pro tuto session)
│   ├── /sessions/:sessionId/edit → Session EDIT view (TipTap WYSIWYG editor + toolbar)
│   ├── /cards                    → Globální seznam karet (Pravidla, Spelly, Monstra, Itemy,
│   │                               Homebrew — filtrování podle typu/edice, klik = detail, ✏️ = editor)
│   ├── /cards/:cardId            → Plnohodnotný detail karty (včetně připnutí na DM Screen / klonování)
│   ├── /cards/new & /cards/:cardId/edit → Plnohodnotný editor karty (pro všechny typy vč. pravidel a spellů)
│   └── /settings                 → Nastavení aplikace (vzhled, Wake Lock, Rule Packs, zálohy)
│
└── Global Overlays
    ├── CommandSearchModal        → Rychlé vyhledávání (Ctrl+K)
    └── DmScreenOverlay           → „Start menu“ připnutých oblíbených pravidel
```

> **Kontextové chování odkazů z Vyhledávání a DM Screenu:**
> - **Mimo session** (např. ze seznamu kampaní nebo karet): kliknutí na kartu / spell / pravidlo otevře její plnohodnotnou stránku detailu (`/cards/:cardId`), odkud ji lze rovnou i editovat.
> - **Během hraní session** (`/sessions/:sessionId`): kliknutí na kartu / spell / pravidlo otevře **plovoucí kartu přímo nad scénářem** (a přidá ji do pravého proužku „Na stole“), takže DM neztratí kontext rozehrané session.

---

## 3. Datový model (TypeScript rozhraní)

Všechna ID používají UUID (`crypto.randomUUID()`), aby při budoucím slučování nebo importu jednotlivých kampaní nevznikaly kolize.

### 3.1 Společné typy a edice

```ts
export type Ruleset = '5e-2014' | '5e-2024';

export type CardType =
  | 'creature' // Postava / Tvor (Roleplay + základní staty + napojené karty)
  | 'ability'  // Schopnost / Akce (Claws, Multiattack, Pack Tactics, Parry, Breath…)
  | 'item'     // Předmět (s volitelným bojovým profilem Zbraně)
  | 'spell'    // Kouzlo
  | 'location' // Lokace
  | 'rule'     // Pravidlo / Condition / DM Screen tabulka
  | 'note';    // Poznámka / Lore

/** TipTap / ProseMirror JSON dokument */
export type RichTextDoc = Record<string, unknown>;
```

### 3.2 Kampaň / Oneshot (Obálka)

```ts
export interface Campaign {
  id: string;
  name: string;
  kind: 'campaign' | 'oneshot';
  ruleset: Ruleset; // Výchozí: '5e-2014'
  description?: string;
  createdAt: string; // ISO timestamp
  updatedAt: string;
}
```

### 3.3 Session & oddělený Runtime State

Hlavní dokument session je oddělený od živého stavu hraní (`SessionRuntimeState`). Při přípravě upravuješ `Session`, při hraní na tabletu se zapisuje hlavně do `SessionRuntimeState`.

```ts
export interface Session {
  id: string;
  campaignId: string;
  title: string;
  order: number;           // Pořadí session v kampani (1, 2, 3...)
  content: RichTextDoc;    // TipTap JSON dokument (včetně inline CardMention uzlů)
  plainText: string;       // Automaticky extrahovaný čistý text pro fulltextové hledání
  summary?: string;        // Volitelné 1-řádkové shrnutí pro seznam sessions
  createdAt: string;
  updatedAt: string;
}

export interface SessionRuntimeState {
  sessionId: string;       // Primární klíč (1:1 k Session)
  activeTrayCardIds: string[]; // Karty v pravém proužku „Na stole“
  scratchpad: string;      // Rychlé poznámky ze hry (Fáze 1 volitelně / Fáze 2)
  // Připraveno pro Fázi 2 (celoobrazovkový Combat režim):
  combat?: CombatState | null;
  updatedAt: string;
}

// Předběžný tvar pro Fázi 2 (v MVP zůstává null)
export interface CombatState {
  round: number;
  activeTurnIndex: number;
  combatants: Array<{
    instanceId: string;
    cardId?: string;       // Odkaz na stat block (u PC nemusí být)
    name: string;          // Např. "Goblin #1"
    kind: 'monster' | 'pc' | 'npc';
    initiative: number;
    maxHp: number;
    currentHp: number;
    tempHp: number;
    ac: number;
    conditions: string[];
    concentratingOn?: string;
    notes?: string;
  }>;
}
```

### 3.4 Jednotná karta (`Card`) — Kampaň i Globální kompendium

Všechny karty (od *Half Cover* přes *Fireball* až po *Kovář Borin*) sdílejí jednu základní obálku. Díky tomu existuje **jen jeden** mechanismus pro `@pilulky`, vyhledávání, plovoucí okna a připínání na DM Screen.

```ts
export interface BaseCard {
  id: string;
  type: CardType;
  title: string;
  aliases: string[];       // Např. ["Poloviční krytí", "Kryt"] pro CZ/EN vyhledávání
  tags: string[];          // Např. ["combat", "condition", "undead"]

  // Kde karta žije:
  scope: 'global' | 'campaign';
  campaignId: string | null; // Vyplněno jen pokud scope === 'campaign'

  // Původ a edice (důležité pro Rule Packs 2014 / 2024 a homebrew):
  ruleset: Ruleset | 'any';
  rulePackId: string | null; // Např. "srd-2014", "srd-2024", "homebrew"
  sourceCardId?: string;     // Pokud byla karta naklonována/upravena ze SRD
  isSystem?: boolean;        // True pro neupravený import ze SRD

  // Obsah pro rychlé čtení a fulltext:
  summary?: string;          // Krátké 1–2 větné shrnutí (zobrazí se i na dlaždici DM Screenu)
  body: RichTextDoc;         // Volný WYSIWYG text (podporuje křížové @odkazy na jiné karty!)
  plainText: string;         // Extrahovaný text ze strukturovaných polí + body pro fulltext

  createdAt: string;
  updatedAt: string;
}
```

#### Typově specifická data (`data` payload)

Pro jednotlivé typy karet rozšíříme `BaseCard` diskriminovanou unií (`Card`):

```ts
export type Card =
  | (BaseCard & { type: 'creature'; data: CreatureData })
  | (BaseCard & { type: 'ability'; data: AbilityData })
  | (BaseCard & { type: 'item'; data: ItemData })
  | (BaseCard & { type: 'spell'; data: SpellData })
  | (BaseCard & { type: 'location'; data: LocationData })
  | (BaseCard & { type: 'rule'; data: RuleData })
  | (BaseCard & { type: 'note'; data: NoteData });
```

**Strukturovaná pole pro MVP (lehká u příběhových karet, plná u 5e mechanik):**

```ts
export interface MonsterData {
  size: string;            // "Small", "Medium", "Large"...
  creatureType: string;    // "Humanoid (goblinoid)"
  alignment?: string;
  ac: string;              // "15 (Leather Armor, Shield)"
  hp: string;              // "7 (2d6)"
  maxHpNumeric?: number;   // Pro rychlé vložení do Fáze 2 Combat Trackeru
  speed: string;           // "30 ft."
  abilities: {
    str: number; dex: number; con: number;
    int: number; wis: number; cha: number;
  };
  savingThrows?: string;   // "DEX +4, WIS +2"
  skills?: string;         // "Stealth +6"
  vulnerabilities?: string;
  resistances?: string;
  immunities?: string;
  conditionImmunities?: string;
  senses?: string;         // "Darkvision 60 ft., passive Perception 9"
  languages?: string;
  cr: string;              // "1/4 (50 XP)"
  traits: NamedEntry[];
  actions: NamedEntry[];
  bonusActions?: NamedEntry[];
  reactions?: NamedEntry[];
  legendaryActions?: NamedEntry[];
}

export interface NamedEntry {
  name: string;
  description: string;     // Podporuje základní formátování / Markdown
}

export interface SpellData {
  level: number;           // 0 = Cantrip, 1–9
  school: string;          // "Evocation", "Abjuration"...
  castingTime: string;     // "1 action"
  range: string;           // "150 feet"
  components: string;      // "V, S, M (a tiny ball of bat guano and sulfur)"
  duration: string;        // "Instantaneous" / "Concentration, up to 1 minute"
  concentration: boolean;
  ritual: boolean;
  classes?: string[];      // ["Wizard", "Sorcerer"]
  higherLevels?: string;
}

export interface NpcData {
  role?: string;           // "Hostinský", "Velitel stráží"
  race?: string;
  locationLabel?: string;
  statBlockCardId?: string; // Volitelný odkaz na Monster stat block (např. Veteran)
  appearance?: string;     // Stručně: vzhled, hlas, manýrismus
  motivation?: string;     // Co chce / jak jedná
  secret?: string;         // Tajemství jen pro DM
}

export interface LocationData {
  region?: string;         // Např. "Severní čtvrť", "1. patro dungeonu"
  readAloud?: string;      // Krátký popis pro přečtení hráčům
  secretsAndTraps?: string;
}

export interface ItemData {
  category?: string;       // "Weapon", "Potion", "Wondrous Item", "Quest Item"
  rarity?: string;         // "Common", "Uncommon", "Rare"...
  attunement?: boolean;
  cost?: string;           // "50 gp"
  weight?: string;         // "0.5 lb."
  properties?: string;     // "Finesse, Light"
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
  /** Volitelná rychlá tabulka pro zobrazení přímo na dlaždici DM Screenu */
  quickTable?: {
    headers: string[];
    rows: string[][];
  };
}

export interface NoteData {
  category?: string;       // "Lore", "Faction", "Quest", "Clue"
}
```

### 3.5 DM Screen („Připnuté na Start“) & Rule Packs

```ts
export interface DmScreenPin {
  id: string;
  cardId: string;          // Odkaz na jakoukoli kartu (pravidlo, stav, spell, homebrew...)
  order: number;           // Pořadí dlaždic na DM Screenu
  size: 'compact' | 'wide'; // Kompaktní dlaždice vs. širší tabulka (např. Ceny / DC)
  group?: string;          // Volitelné seskupení ("Combat", "Conditions", "Economy"...)
}

export interface RulePack {
  id: string;              // Např. "srd-2014", "srd-2024", "homebrew"
  name: string;            // "D&D 5e SRD (2014)"
  ruleset: Ruleset;
  version: string;
  cardCount: number;
  importedAt: string;
}
```

### 3.6 Nastavení aplikace (`AppSettings`)

Ukládáno v `localStorage` (okamžitě dostupné ještě před vykreslením Reactu, takže při startu v tmavém režimu aplikace neproblikne bíle):

```ts
export interface AppSettings {
  theme: 'light' | 'dark' | 'system';
  wakeLockMode: 'off' | 'session-only' | 'always'; // Nevypínání displeje (Screen Wake Lock API)
  scriptFontSize: 'sm' | 'md' | 'lg';              // Pohodlí čtení na tabletu
  defaultRuleset: Ruleset;                         // Výchozí edice pro nové kampaně ('5e-2014')
}
```

---

## 4. IndexedDB schéma (Dexie.js) & Fulltextové vyhledávání

### Tabulky v Dexie.js

```ts
db.version(1).stores({
  campaigns: 'id, kind, ruleset, updatedAt',
  sessions: 'id, campaignId, order, updatedAt',
  sessionRuntime: 'sessionId, updatedAt',
  cards: 'id, type, scope, campaignId, ruleset, rulePackId, title, *tags, *aliases, updatedAt',
  rulePacks: 'id, ruleset',
  dmScreenPins: 'id, cardId, order',
});
```

### Jak bude fungovat rychlé vyhledávání (`🔍` / `Ctrl+K`)

Pro osobní databázi (řádově 1 000–3 000 karet ze SRD + desítky/stovky kampaňových karet a sessions) je v prohlížeči **okamžité (< 15 ms)** držet lehký in-memory vyhledávací index (např. **MiniSearch** nebo vlastní normalizované skórování bez diakritiky):

1. **Normalizace bez diakritiky:** Hledání `kryti` najde `Poloviční krytí` (alias u karty *Half Cover*), hledání `kovar` najde `Kovář Borin` i zmínku ve staré session.
2. **Kontextové řazení výsledků:**
   - Pokud jsi uvnitř kampaně (s edicí `5e-2014`), výsledky se seskupí přehledně do 3 sekcí:
     1. **Karty aktuální kampaně** (nejvyšší priorita)
     2. **Sessions aktuální kampaně** (prohledává `session.plainText`, ukáže název session + zvýrazněný úryvek ~120 znaků kolem nalezeného slova)
     3. **Globální kompendium & Pravidla** (upřednostní `ruleset` aktuální kampaně, u druhé edice zobrazí štítek `2024`)
3. **Akce po kliknutí na výsledek:**
   - Klik na **kartu / pravidlo** → mimo session přejde na její plnohodnotný detail (`/cards/:cardId`); během hraní session otevře **plovoucí kartu nad scénářem** a přidá ji do proužku „Na stole“.
   - Klik na **nález ve starší session** → buď přejde na danou session, nebo (pokud jsi zrovna v rozehrané session) nabídne rychlý čtecí náhled v plovoucím okně, abys nemusel opustit aktuální scénář.

---

## 5. Klíčové technické mechanismy

### 5.1 TipTap Editor a `@pilulky` (`CardMention` Node)

Aby odkazy v textu byly spolehlivé i po přejmenování karty (nebo jejím smazání):

- V TipTap JSON je pilulka uložena jako vlastní inline uzel:
  ```json
  {
    "type": "cardMention",
    "attrs": {
      "cardId": "uuid-karty",
      "cardType": "monster",
      "fallbackLabel": "Goblin"
    }
  }
  ```
- Při vykreslení (`NodeView`) si pilulka živě načte aktuální název a typ z lokální DB/cache — když přejmenuješ NPC z „Neznámý cizinec“ na „Lord Varen“, aktualizuje se ve všech sessions automaticky. Pokud kartu smažeš, zobrazí se decentně přeškrtnutý `fallbackLabel`.
- **Psaní `@` v editoru:** Otevře kontextové menu s vyhledáváním v kartách kampaně + kompendiu. Poslední položkou v menu je vždy **`+ Vytvořit novou kartu „<napsaný text>“`** → otevře rychlý mini-dialog pro výběr typu karty (`NPC / Lokace / Item / Monster / Poznámka`), kartu uloží a rovnou vloží pilulku do textu bez přerušení psaní.
- **Vlastní bloky v editoru:**
  - `readAloudBlock` (vizuálně odlišený rámeček s jemným pozadím pro text určený hráčům).
  - `taskList` / checkboxy (standardní TipTap rozšíření — fungují jako checklist stop a scén).
  - `details` / sbalitelný blok pro tajné DM poznámky.

### 5.2 Správce plovoucích karet (`FloatingCardLayer`) a pravý proužek „Na stole“

Zustand store (`useTableStore`) řídí jen lehký UI stav nad obrazovkou:

```ts
interface FloatingWindow {
  windowId: string;
  cardId: string;
  x: number;
  y: number;
  width: number;
  zIndex: number;
  pinned: boolean; // false = Rychlý náhled (zavře se klikem mimo), true = zůstává na stole
}
```

- **Otevření z `@pilulky` v session:**
  1. Přidá `cardId` do `sessionRuntime.activeTrayCardIds` (pokud tam není) → objeví se v pravém proužku „Na stole“.
  2. Otevře plovoucí okno (nebo pokud už je otevřené, přenese ho navrch).
  3. Pokud na obrazovce zrovna visí jiný *nepřipnutý* (`pinned: false`) rychlý náhled, nahradí ho, aby se okna nehromadila.
- **Interakce myší i prstem (Pointer Events):**
  - Tažení za hlavičku karty (`onPointerDown` + `setPointerCapture`) posouvá kartu po obrazovce a automaticky přepne `pinned: true`.
  - Kliknutí na špendlík `📌` v hlavičce přepne `pinned` ručně.
  - V pravém proužku „Na stole“ má každá karta malý křížek pro odebrání ze stolu a dole tlačítko **Vyčistit stůl**.

### 5.3 Hybridní SRD podklady a Rule Packs

Abychom nemuseli stovky SRD monster, kouzel a pravidel opisovat ručně:
- Vytvoříme malý **konverzní skript (Node/TS skript v `scripts/`)**, který vezme otevřená **D&D 5e SRD 5.1 (2014, CC-BY-4.0)** data (např. z veřejného repozitáře `5e-bits/5e-database` / Open5e JSON) a převede je do našeho čistého `RulePack` JSON formátu (`public/rule-packs/srd-2014.json`).
- Aplikace si při prvním spuštění automaticky (nebo jedním klikem v Nastavení) načte výchozí balíček **5e 2014 SRD + výchozí DM Screen piny** do IndexedDB.
- Později úplně stejným mechanismem přidáme `srd-2024.json` i možnost nahrát vlastní JSON/MD balíček z disku.
- **Úprava SRD karty (Copy-on-Write):** Při pokusu upravit systémovou SRD kartu má uživatel dvě volby: *„Upravit jen pro tuto kampaň (vytvoří kopii v kampani)“* nebo *„Upravit globálně (uloží do mého Homebrew)“*. Originální SRD data se tak dají kdykoli aktualizovat bez ztráty tvých úprav.

### 5.4 Export / Import přes Google Disk

- Jeden jasný formát zálohy `.dmtools.json`:
  ```ts
  export interface BackupFile {
    schemaVersion: 1;
    exportedAt: string;
    scope: 'full' | 'campaign' | 'rule-pack';
    campaigns: Campaign[];
    sessions: Session[];
    sessionRuntime: SessionRuntimeState[];
    cards: Card[];           // Při 'full' jen uživatelské/upravené karty (SRD lze dohrát lokálně, aby soubor byl malý!)
    dmScreenPins: DmScreenPin[];
  }
  ```
- **Proč neexportovat surové SRD do zálohy?** Soubor se zálohou tvých kampaní a homebrew bude mít pár desítek až stovek kilobajtů místo megabajtů, takže export/import přes Google Disk mezi PC a tabletem bude bleskový.
- Při importu aplikace nabídne přehled („Nalezeno: 2 kampaně, 6 sessions, 42 karet“) a volbu: **Sloučit / aktualizovat podle ID a času** (výchozí pro PC ↔ Tablet) nebo **Kompletně přepsat lokální data**.

### 5.5 Obrazovka Nastavení (`/settings`) & Screen Wake Lock

Samostatná stránka Nastavení (dostupná z levé navigace) drží horní Action Bar čistý a soustřeďuje všechna provozní nastavení na jedno místo:
- **Vzhled & Čitelnost:** Světlý („papírový“) / Tmavý / Podle systému + velikost písma scénáře pro pohodlné čtení na tabletu.
- **Nevypínání displeje (Screen Wake Lock API):** Využívá nativní prohlížečové `navigator.wakeLock.request('screen')` (funguje v moderním Chrome, Edge i Safari/iPadOS). Výchozí režim **`session-only`** automaticky udrží displej tabletu rozsvícený, kdykoli máš otevřenou session, a při návratu do aplikace z jiné karty (`visibilitychange`) zámek sám obnoví.
- **Pravidla & Rule Packs:** Výchozí edice (`5e-2014` / `5e-2024`), správa a import Rule Packs, reset výchozích pinů DM Screenu.
- **Zálohy & Synchronizace:** Export/Import `.dmtools.json` (Google Disk workflow), přehled počtu záznamů v DB a v budoucnu (Fáze 3) propojení Google Drive sync.

---

## 6. Navrhovaná struktura projektu (`src/`)

```
dm-tools/
├── docs/                       # Analýza, koncept a architektura
├── public/
│   └── rule-packs/             # Předkonvertované SRD JSON balíčky (srd-2014.json...)
├── scripts/                    # Konvertor veřejných SRD podkladů -> náš RulePack JSON
└── src/
    ├── db/                     # Dexie schéma, migrace, seed výchozích dat, export/import
    ├── types/                  # TypeScript rozhraní (Campaign, Session, Card, RulePack...)
    ├── store/                  # Zustand stores (plovoucí okna, DM Screen, vyhledávání)
    ├── services/               # Fulltextové vyhledávání, extrakce plainText, Wake Lock hook
    ├── components/
    │   ├── layout/             # AppShell, TopActionBar, NavDrawer
    │   ├── editor/             # TipTap editor, CardMention pilulka, ReadAloud box
    │   ├── cards/              # Renderery a formuláře karet (MonsterStatBlock, Spell, NPC...)
    │   ├── floating/           # FloatingCardLayer, FloatingCardWindow, ActiveTray (pravý proužek)
    │   ├── search/             # CommandSearchModal (Ctrl+K)
    │   └── dm-screen/          # DmScreenOverlay (Start menu dlaždic + správa pinů)
    └── pages/
        ├── CampaignsPage.tsx      # Seznam kampaní / oneshotů
        ├── CampaignDetailPage.tsx # Seznam sessions (Play / ✏️ Edit) + Karty kampaně
        ├── SessionPlayPage.tsx    # Čistý DM stůl (Papír + Na stole + FloatingCardLayer)
        ├── SessionEditPage.tsx    # WYSIWYG editor scénáře
        ├── CardsPage.tsx          # Globální seznam karet (Pravidla, Spelly, Bestiář, Homebrew)
        ├── CardDetailPage.tsx     # Plnohodnotný detail libovolné karty
        ├── CardEditPage.tsx       # Plnohodnotný editor libovolné karty (vč. pravidel a spellů)
        └── SettingsPage.tsx       # Nastavení (vzhled, Wake Lock, Rule Packs, zálohy)
```

---

## 7. Plán implementace MVP (po malých krocích)

Až dáš zelenou k programování, rozdělíme MVP do 6 přehledných milníků, kde po každém bude aplikace funkční a testovatelná:

1. **Milník 1 — Základ aplikace & Databáze:** Inicializace Vite + React + TS + Tailwind (světlý papírový + tmavý režim) + PWA, Dexie DB, základní `AppShell` (horní Action Bar + vysouvací navigace), CRUD kampaní a seznam sessions (klik = Play, `✏️` = Edit).
2. **Milník 2 — Seznam karet, detail a vlastní editor karet:** Plnohodnotné obrazovky `/cards`, `/cards/:id` a `/cards/:id/edit` pro všechny typy karet (včetně vlastního editoru pravidel, spellů a D&D 5e stat blocků) + kampaňové karty.
3. **Milník 3 — WYSIWYG Editor & `@pilulky`:** TipTap editor na stránce Edit (Read-aloud box, checkboxy, formátování), vlastní `@` mention pilulky s našeptávačem a tvorbou karty za běhu, extrakce `plainText`.
4. **Milník 4 — DM stůl (Play View + Plovoucí karty + Pravý proužek „Na stole“):** Čistý čtecí režim session, klik na pilulku → přidání do pravého proužku + otevření plovoucí karty, drag & pin `📌`, křížové odkazy mezi kartami.
5. **Milník 5 — Vyhledávání (`Ctrl+K`), DM Screen & SRD 2014 základ:** Fulltext přes karty, pravidla i dřívější sessions; DM Screen jako připnuté dlaždice s výchozí 5e 2014 sadou (Cover, Conditions, DC, ceny…); konvertor a import SRD 5e 2014 balíčku.
6. **Milník 6 — Export / Import & Tablet PWA doladění:** Export/Import `.dmtools.json` pro přenos přes Google Disk, testování dotykového ovládání pro tablet (velikosti cílů, responsivita, offline caching).

# DM Tools — Interní Changelog

Průběžný záznam postupu vývoje aplikace podle milníků definovaných v [03-datovy-model-a-architektura.md](03-datovy-model-a-architektura.md).

---

## [Milník 6.2] — Filtrování karet podle kampaně (combobox + toggle přepínače) (2026-12-09)

### Vylepšeno
- **Jednotná lišta filtrů na `/cards` (`CardsPage.tsx`, `CardListView.tsx`, `useCardsViewStore.ts`):**
  - Odstraněny horní záložky (*Globální kompendium / Všechny karty*) a nahrazeny čistou lištou s **comboboxem kampaně** (*Bez kampaňových karet* / *Všechny kampaně* / konkrétní kampaň) a **toggle přepínačem `Globální`** (včetně ochrany proti prázdné kombinaci a perzistence ve store).
  - Přepínač pro **dílčí schopnosti SRD monster** nahrazen stejným vizuálně sladěným pilulkovým toggle přepínačem s kompaktním počítadlem zarovnaným vpravo v téže liště.
  - Kampaňové karty v globálním přehledu nově zobrazují kompaktní štítek s názvem své kampaně; při vybrané konkrétní kampani tlačítko **Nová karta** tuto kampaň rovnou předvyplní.

---

## [Milník 6.1] — Kontextová navigace & čistý krok Zpět napříč aplikací (2026-12-09)

### Opraveno & Vylepšeno
- **Jednotný navigační kontext (`src/utils/navigation.ts`):**
  - Všechny vstupy na detail a editor karet (`CardListView`, `CardsPage`, `CampaignDetailPage`, `FloatingCardWindow`, `SessionEditPage`, `CardRenderer`, `CommandSearchModal`, `DmScreenOverlay`) nyní předávají reálný původ (`location.state.from`).
  - Šipka `← Zpět` na detailu i v editoru karty se vždy vrací přes skutečnou historii prohlížeče (`navigate(-1)` s bezpečným fallbackem při přímém otevření URL), takže kampaňová karta otevřená z *Karty & Pravidla* vrátí zpět na `/cards`, karta z plovoucího okna nebo `@pilulky` v editoru vrátí zpět do dané session a vnořené prokliky mezi kartami (*Goblin → Scimitar*) se korektně vrací krok za krokem.
- **Konec cyklování historie po editaci (`CardEditPage.tsx`, `CardDetailPage.tsx`):**
  - Uložení existující karty otevřené z detailu se vrací přes `navigate(-1)` bez duplikování záznamu v historii; vytvoření nové karty nebo Copy-on-Write kopie SRD používá `replace: true` se zachováním původního `← Zpět`.
- **Kontextové drobečky & klikací štítek kampaně (`TopActionBar.tsx`, `CardRenderer.tsx`):**
  - Drobečková navigace v horní liště respektuje trasu, ze které uživatel na kartu přišel (včetně klikatelného návratu na session).
  - Na detailu kampaňové karty přibyl klikací štítek s názvem kampaně, kterým lze kdykoli záměrně skočit do kampaně, aniž by se přepisovalo tlačítko `← Zpět`.

---

## [Milník 6] — Export / Import záloh (`.dmtools.json`) & PWA doladění pro tablet (2026-12-09)

### Přidáno
- **Zálohovací a přenosová služba (`src/db/backupService.ts`, rozšíření `BackupFile` v `models.ts`):**
  - **Kompletní export (`.dmtools.json`):** Exportuje kampaně, sessions, stav DM stolu (`sessionRuntime`), karty, připnuté dlaždice DM Screenu, `rulePacks` i nastavení aplikace. Ve výchozím nastavení obsahuje i systémové SRD karty (soběstačný balíček ~4,5 MB pro Google Disk); jedním zaškrtnutím lze případně vyexportovat jen vlastní data (~desítky KB).
  - **Export jedné kampaně / oneshotu (`CampaignDetailPage.tsx`):** Přibalí kampaň, všechny její sessions, stav stolu, kampaňové karty a automaticky rekurzivně dohledá i vlastní (non-SRD) globální karty odkazované přes `@pilulky` nebo vazby v kartách.
  - **Bezpečný import s náhledem (`SettingsPage.tsx`):** Validuje schéma `schemaVersion: 4`, před zápisem zobrazí přesné počty kampaní, sessions, vlastních i SRD karet a umožní zvolit **Sloučit / aktualizovat podle ID** (doporučeno) nebo **Kompletně přepsat lokální databázi** (pro čistou synchronizaci PC → tablet), vše v jedné atomické Dexie transakci s automatickým pročištěním in-memory cache seznamu karet (`useCardsViewStore.clearCache()`).
- **Tabletové UX & PWA doladění (`index.html`, `vite.config.ts`, `index.css`, `TopActionBar.tsx`, `useTableStore.ts`, `FloatingCardLayer.tsx`, `FloatingCardWindow.tsx`):**
  - Doplněny Apple/Android standalone PWA meta tagy (`viewport-fit=cover`, `apple-mobile-web-app-capable`, `apple-touch-icon`) a rozšířen Web App Manifest (`id`, `start_url`, `lang: 'cs'`, `orientation: 'any'`).
  - Automatické hlídání hranic plovoucích oken při otočení tabletu (`clampWindowsToViewport()` na `resize` a `orientationchange`) + větší dotykové ovládací prvky v hlavičce oken (`36×36px`) a větší checkboxy na dotykových zařízeních (`pointer: coarse`).
  - Přidán nenápadný **Offline** indikátor do horní lišty (`TopActionBar`), když je tablet bez připojení.
- **Licence & Zdroje pravidel (`README.md`, `SettingsPage.tsx`):**
  - Doplněna oficiální CC-BY-4.0 citace pro D&D 5e SRD 5.1 (Wizards of the Coast LLC) a uvedení zdroje `5e-bits / 5e-database` (MIT).

---

## [Milník 5.2] — Rychlé načítání seznamu karet: Lazy load, cache & perzistence filtrů/scrollu (2026-12-09)

### Opraveno & Zrychleno
- **Zustand store pro stav seznamu karet (`src/store/useCardsViewStore.ts`):**
  - Drží přepínač *Globální / Všechny karty*, zvolený typ karty, podfiltr *Postav & Tvorů*, filtr edice, text hledání, přepínač *Zobrazit dílčí schopnosti SRD monster*, aktivní záložku kampaně (*Sessions / Karty*) i přesnou `scrollY` pozici a počet načtených karet.
  - Lehká in-memory cache posledních načtených karet odstraňuje bliknutí „Načítám karty…“ při kroku zpět a umožňuje okamžitou obnovu scroll pozice na pixel.
- **Postupné vykreslování / Lazy Load (`CardListView.tsx`, `CardsPage.tsx`, `CampaignDetailPage.tsx`):**
  - Místo renderování všech 1 345+ karet najednou se vykresluje po dávkách **60 položek** s automatickým dočítáním přes `IntersectionObserver` (`rootMargin: 400px`) i záložním tlačítkem „Načíst další“. Návrat z detailu karty je nyní okamžitý.

---

## [Milník 5.1] — Nativní TipTap tabulky & plný Markdown převodník pro SRD (2026-12-09)

### Přidáno & Opraveno
- **Nativní TipTap tabulky (`@tiptap/extension-table`, `RichTextEditor.tsx`, `RichTextViewer.tsx`, `index.css`):**
  - Přidán `TableKit` (vč. podpory `H4` nadpisů) do editoru i čtecího vieweru.
  - V editoru scénářů i karet přibylo tlačítko **Vložit tabulku** a kontextová lišta pro úpravu řádků/sloupců (`+ Řádek`, `− Řádek`, `+ Sloupec`, `− Sloupec`, `Smazat tabulku`).
  - Doplněno responzivní stylování tabulek (`.dm-prose .tableWrapper`) pro světlý i tmavý režim a správná extrakce `plainText` z buněk tabulek v `cardMeta.ts`.
- **Plný Markdown → TipTap převodník (`scripts/build-rule-packs.ts`):**
  - Převedeno **68 GFM tabulek** napříč SRD pravidly (*Ability Scores and Modifiers*, *Objects*…), kouzly (*Teleport*, *Confusion*…) i magickými předměty (*Potion of Healing*, *Deck of Many Things*…) do nativních TipTap `table` uzlů.
  - Přidán parser inline formátování (`***bold italic***`, `**bold**`, `*italic*`, `` `code` ``), nadpisů `H1–H4`, číslovaných seznamů a citací (`>`).
  - Opraveno generování `summary` u karet pravidel, aby přeskočilo řádky tabulek (`|...|`) a Markdown značky.

---

## [Milník 5] — SRD 2014 konvertor & bezpečný reimport, plný DM Screen & `Ctrl+K` se snippety (2026-12-09)

### Přidáno
- **Rozšíření modelu karet (`models.ts`, `CardRenderer.tsx`, `CardListView.tsx`, `CardLinkPicker.tsx`, `RichTextEditor.tsx`):**
  - Přidán příznak `hiddenInCatalog?: boolean`, který skrývá dílčí SRD schopnosti monster z hlavního seznamu karet a `@` našeptávače (v seznamu karet lze kdykoli zobrazit přepínačem *„Zobrazit i dílčí schopnosti SRD monster“*).
  - Přidáno pole `spellSlots?: Record<string, number>` na `StatBlockData` se zobrazením slotů v sekci *Spellcasting* (např. *Acolyte*, *Mage*, *Lich*).
- **SRD 2014 konvertor (`scripts/build-rule-packs.ts`, `npm run build:srd`) → `public/rule-packs/srd-2014.json`:**
  - Generuje kompletní 5e 2014 SRD balíček pod **pevnými deterministickými ID** (`srd-2014:<type>:<index>`): **334 monster** (s automaticky napojenými SRD zbraněmi při shodě názvu + kostek, napojenými SRD spelly a `spellSlots`), **319 spellů** (vč. AoE, Attack, Save, vícenásobného Damage/Heal a auto-detekovaných kondic), **599 itemů** (237 Equipment + 362 Magic Items vč. profilů zbraní a léčivých lektvarů), **15 kondic** a **33 sekcí pravidel** (s českými aliasy) + **12 kurátorovaných DM Screen taháků** s `quickTable`.
  - Časté sdílené schopnosti (≥ 3 monstra) se generují jako viditelné katalogové karty, specifické akce monster jako dílčí subkarty (`hiddenInCatalog: true`).
- **Bezpečný import / reimport SRD & Reset DB (`src/db/rulePackService.ts`, `SettingsPage.tsx`, `AppShell.tsx`):**
  - Automatický seed SRD 2014 a výchozích 12 pinů DM Screenu při prvním spuštění prázdné aplikace (kešováno i pro offline PWA).
  - Tlačítko **`Reimportovat / Obnovit SRD 2014`** v Nastavení bezpečně obnoví systémové SRD karty přes `bulkPut` bez zásahu do kampaní, sessions či vlastního homebrew; přidáno i **`Obnovit výchozí DM Screen`** a nouzový **`Resetovat lokální databázi`** s dvojitým potvrzením.
- **Plný DM Screen (`src/components/dm-screen/DmScreenOverlay.tsx`):**
  - Nástěnka připnutých dlaždic („Start menu“ oblíbených pravidel) s přímým zobrazením kompaktních tabulek, filtrem, připínáním libovolných karet (`+ Připnout kartu`), přepínačem úprav (pořadí `←/→`, šířka 1/2 sloupce, odepnutí) a kontextovým otevíráním (během session otevře plovoucí kartu na DM stole).
- **Vylepšené `Ctrl+K` vyhledávání (`src/components/search/CommandSearchModal.tsx`):**
  - Kontextové řazení (nejdřív karty a sessions aktuální kampaně, pak globální pravidla a kompendium, bez diakritiky přes názvy i CZ/EN aliasy).
  - Fulltextové vyhledávání v textech všech sessions s **úryvkem kontextu** a tlačítkem **„Náhled“** pro rychlé přečtení starší session bez opuštění aktuálně rozehrané session.

---

## [Milník 4] — DM stůl: Pravý proužek „Na stole“ & Plovoucí karty (2026-12-09)

### Přidáno
- **Perzistence stolu v Dexie (`src/db/runtimeRepository.ts`):** Ukládání připnutých karet aktuální scény (`activeTrayCardIds`) do `sessionRuntime` (přidání, odebrání jedné karty, vyčištění celého stolu).
- **Správce plovoucích oken (`src/store/useTableStore.ts`):**
  - Plovoucí okna žijí výhradně na aktivní obrazovce hraní session (`SessionPlayPage`) a při jejím opuštění se automaticky vyčistí.
  - 1-tap chování: klik na `@pilulku` okamžitě otevře plovoucí kartu **a zároveň** ji přidá do pravého proužku „Na stole“.
  - Rozlišení **Rychlý náhled** (`pinned: false` — nahrazuje předchozí nepřipnutý náhled a zavře se tapnutím zpět na scénář) vs. **Připnuté okno** (`pinned: true` — zůstane plavat nad scénářem i při scrollování a umožňuje vyložit více karet vedle sebe s kaskádovým odsazením).
- **Komponenty DM stolu (`src/components/floating/`):**
  - `ActiveTray`: Pevný pravý proužek „Na stole“ na PC a tabletu na šířku (`md+`), na úzkém displeji plovoucí tlačítko `Na stole (N)` otevírající vysouvací šuplík zprava. Obsahuje 1-tap toggle karty, indikátor připnutí `📌`, odebrání karty a tlačítko **Vyčistit stůl**.
  - `FloatingCardWindow` & `FloatingCardLayer`: Přetahování hlavičky myší i prstem (Pointer Events s automatickým připnutím při posunu), 1-tap přepínač šířky okna (kompaktní / široké), přímý proklik na detail/editaci karty a plná podpora **křížových odkazů** uvnitř plovoucích karet (zbraně, schopnosti, spelly, lokace, kondice i `@pilulky` otevírají další plovoucí karty bez opuštění session).
- **Kontextové `Ctrl+K` vyhledávání (`AppShell.tsx`):** Během hraní session otevírá vyhledanou kartu přímo jako plovoucí kartu na DM stole (místo přesměrování pryč ze scénáře); mimo session dál otevírá plný detail karty.

---

## [Milník 3] — TipTap WYSIWYG editor, `@pilulky` & křížové odkazy (2026-12-09)

### Přidáno
- **Vlastní TipTap v3 uzly (`src/components/editor/extensions/`):**
  - `CardMention` + `CardMentionNodeView`: Inline atomické barevné `@pilulky` uložené jako `{ cardId, cardType, fallbackLabel }`. Živě čtou aktuální název a typ karty z Dexie (přejmenování karty se projeví všude okamžitě; smazaná karta se decentně přeškrtne).
  - `ReadAloudBlock`: Vizuálně odlišený blok „Popis pro hráče (Read-aloud)“.
  - `DmSecretBlock`: Vizuálně odlišený blok „DM poznámka“.
- **`@` našeptávač karet & rychlé zakládání za běhu (`CardMentionPopup.tsx`, `QuickCreateCardModal.tsx`):**
  - Při psaní `@` vyskočí u kurzoru prohledávatelné menu (bez diakritiky přes názvy i aliasy, s předností pro karty aktuální kampaně a její edici) s ovládáním klávesnicí (`↑/↓/Enter/Tab/Esc`) i myší.
  - Poslední položkou je vždy **`+ Vytvořit novou kartu „…“`**, která přes rychlý modal založí novou kartu a rovnou vloží `@pilulku` do textu bez přerušení psaní.
- **`RichTextEditor` & `RichTextViewer` (`src/components/editor/`, `src/index.css`):**
  - Formátovací lišta ve stylu Google Docs (`H1–H3`, tučné/kurzíva/přeškrtnuté, odrážky, číslovaný seznam, checklisty, `Read-aloud`, `DM poznámka`, oddělovač, tlačítko `@ Vložit kartu`, Undo/Redo).
  - Čtecí `RichTextViewer` (`editable: false` — na tabletu nevyskakuje klávesnice) s klikacími `@pilulkami` a **interaktivním odškrtáváním checkboxů přímo v Play režimu** s automatickým uložením.
- **Integrace do obrazovek:**
  - `SessionEditPage`: Plný TipTap editor s debounced autosavem (800 ms), `Ctrl+S` a automatickou extrakcí `plainText` pro fulltextové hledání.
  - `SessionPlayPage`: Čisté čtecí vykreslení scénáře s podporou odškrtávání checkboxů a klikání na `@pilulky`.
  - `CardEditPage` & `CardRenderer`: Kompaktní TipTap editor a viewer pro volný popis karet — **křížové `@pilulky` tak fungují i přímo v popisech karet**.

---

## [Milník 2.7] — Jednotný bojový efekt (`CombatEffect`) pro Itemy, Spelly i Schopnosti + Kondice (2026-12-09)

### Změněno & Přidáno
- **Sjednocená, kombinovatelná bojová mechanika (`CombatEffect` v `src/types/models.ts` a `src/services/dndMath.ts`):**
  - Nahrazen výlučný přepínač *Útok vs. Save* a oddělený `WeaponProfile` jediným sdíleným stavebnicovým blokem pro **`Item`**, **`Spell`** i **`Schopnost / Akce` (`ability`)**.
  - Skládá se z 5 nezávislých a kombinovatelných částí: **Dosah & Oblast (`Reach/Range` + `Area / AoE`)**, **Hod na útok (`To Hit` — automatický `mod + PB + magicBonus` nebo pevný `+X`)**, **Záchranný hod (`Saving Throw` — automatické `8 + PB + mod` nebo pevné DC, lze kombinovat s útokem!)**, **Damage & Healing (0..N řádků s triggerem `on-hit` / `on-failed-save` / `always` / `versatile-2h`)** a **15 oficiálních D&D 5e kondic (`Conditions`)**.
- **Sdílené komponenty (`CombatEffectEditor.tsx`, `CombatEffectView.tsx`):**
  - Jednotný, srozumitelný editor bojového efektu napojený do `ItemFormFields`, `SpellFormFields` i `AbilityFormFields`.
  - Jednotný renderer `CombatEffectBadges` s živým přepočtem proti stat blocku postavy (včetně přepočítaných řádků přímo u spellů v sekci *Spellcasting* na kartě postavy) a automatickým proklikem na kartu pravidla u aplikovaných kondic (`Frightened`, `Prone`, `Poisoned`…).
- **Dokumentace:** Zapsán referenční přehled modelu karet a mechanik do `docs/05-model-karet-a-mechanik.md`.

---

## [Milník 2.6] — Stavebnicový systém karet & automatický D&D 5e přepočet (2026-12-08)

### Změněno & Přidáno
- **Kompoziční (stavebnicový) model karet (`src/types/models.ts`, `src/db/database.ts`):**
  - Zjednodušena databáze na čistou `dm-tools` v1 (bez historických migrací).
  - Přidán nový typ karty **`ability` („Schopnost / Akce“)** se slotem (`Trait`, `Action`, `Bonus Action`, `Reaction`, `Legendary Action`), volitelným `usage` (`Recharge 5–6`, `3/Day`…) a mechanikou (`Jen popis` / `Útok` / `Save DC`).
  - Rozšířena karta **`item`** o volitelný **Profil zbraně (`WeaponProfile`)**: `Melee/Ranged`, atribut (`STR`/`DEX`/`Finesse`), `damageDice`, `damageType`, `versatileDice`, `reachOrRange`, `magicBonus` (`+0` až `+3`) a `extraDamage`.
  - Z karty **`creature` („Postava / Tvor“)** odstraněno ruční vypisování seznamů Traits/Actions/Reactions — postava drží jen základní jádro (Roleplay + základní staty + CR/PB + `Spellcasting Ability`) a napojené karty (`itemCardIds`, `abilityCardIds`, `spellCardIds`, `locationCardIds`). Při použití šablony navíc automaticky dědí i její připojené karty a přičítá vlastní.
- **Výpočetní D&D 5e engine (`src/services/dndMath.ts`):**
  - Automatický výpočet `Proficiency Bonus` z CR (s možností ručního přepsání).
  - Automatický přepočet **`To Hit`** (`mod + PB + bonus`) a **`Damage`** (`dice + mod + bonus`, u `Finesse` bere automaticky vyšší ze STR/DEX) pro všechny připojené zbraně i útočné schopnosti.
  - Automatický přepočet **`Save DC`** (`8 + PB + mod`) pro schopnosti se záchranným hodem i **`Spell Save DC` + `Spell Attack Bonus`** pro kouzla postavy.
- **Živé skládání stat blocku v `CardRenderer.tsx`:**
  - Karta postavy/tvora automaticky roztřídí připojené zbraně do **Actions**, schopnosti podle jejich slotu do **Traits / Actions / Bonus Actions / Reactions / Legendary Actions**, spelly do **Spellcasting** (seřazené podle levelu) a nezbraňové itemy do **Ostatního vybavení**. Každá položka je klikatelným odkazem na zdrojovou kartu.

---

## [Milník 2.5] — Sjednocená karta `Postava / Tvor` & provázání karet (2026-12-08)

### Změněno & Přidáno
- **Sjednocení `monster` + `npc` → `creature` („Postava / Tvor“):**
  - Odstraněna duplicita při zakládání unikátních bojujících NPC — jedna karta `creature` má volitelné sekce **Příběh & Roleplay** (zapnout/vypnout) a **Bojový Stat Block** (`Bez stat blocku` / `Vlastní přímo zde` / `Šablona z jiné karty` s možností převést šablonu jedním klikem na vlastní upravitelnou kopii).
  - Přidána Dexie migrace databáze (`v1 → v2` v `src/db/database.ts`), která případné dříve založené `monster`/`npc` karty automaticky převede na `creature`.
- **Provázané karty (Spelly, Lokace, Itemy) & zpětné vazby:**
  - Vytvořen prohledatelný `CardLinkPicker` (`src/components/cards/CardLinkPicker.tsx`) pro rychlé propojování karet bez diakritiky.
  - Karta **Postava / Tvor** podporuje přímé napojení karet **Lokací**, **Itemů** a **Spellů**; karta **Lokace** podporuje napojení **Postav/Tvorů** a **Itemů**.
  - `CardRenderer` zobrazuje napojené karty jako klikatelné pilulky (připravené i pro plovoucí okna na DM stole), vykresluje i šablonový stat block přímo uvnitř karty a automaticky zobrazuje sekci **„Provázáno z jiných karet“** (zpětné vazby).
- **Podfiltr v seznamu karet (`CardListView`):** Při vybrání kategorie *Postavy & Tvorové* přibyl rychlý podfiltr `Vše` / `S roleplay sekcí (NPC)` / `Se stat blockem (bojové)`.
- **Strukturované útoky v akcích stat blocku (`AttackSpec`):** Sekce `Actions`, `Bonus Actions`, `Reactions` a `Legendary Actions` mají tlačítko **`+ Přidat útok`** (typ útoku `Melee/Ranged Weapon & Spell`, `+To Hit`, `Reach/Range`, `Damage`, `Damage Type`, volitelný `Extra Damage` a doplňující efekt) vedle obecných akcí (`Multiattack`, `Fire Breath`…). V `CardRenderer` se útoky vykreslují přehledně s výraznými badgemi připravenými pro budoucí 1-click Dice Roller.

---

## [Milník 2] — Seznam karet, detail & plnohodnotný editor všech typů karet (2026-12-07)

### Přidáno
- **Metadata & CRUD karet (`src/components/cards/cardMeta.ts`, `src/db/cardRepository.ts`):**
  - Barevné štítky, ikony, výchozí struktury dat a normalizace bez diakritiky pro všech 7 typů karet (`monster`, `npc`, `location`, `item`, `spell`, `rule`, `note`).
  - Plné CRUD operace nad Dexie včetně automatického přepočtu `plainText` pro fulltextové hledání, **Copy-on-Write klonování** (`cloneCard`) do globálního Homebrew nebo konkrétní kampaně a živého připínání na DM Screen (`toggleDmScreenPin`).
- **Znovupoužitelný `CardRenderer` (`src/components/cards/CardRenderer.tsx`):**
  - Kompletní D&D 5e stat block pro `monster` (AC, HP, Speed, 6 atributů s modifikátory, Saves, Skills, Resistances/Immunities, Traits, Actions, Bonus Actions, Reactions, Legendary Actions).
  - Strukturované zobrazení pro `spell` (Level, School, Concentration/Ritual badges, Casting Time, Range, Components, Duration, Classes, At Higher Levels), `npc` (včetně prokliku na propojený stat block), `location` (Read-aloud box + tajemství pro DM), `item`, `rule` (včetně `quickTable`) i `note`.
  - Připravený režim `compact` a callback `onCardLinkClick` pro plovoucí okna v Milníku 4.
- **Plnohodnotný editor karet (`src/pages/CardEditPage.tsx`, `src/components/cards/CardFormFields.tsx`):**
  - Samostatný editor pro `/cards/new` i `/cards/:cardId/edit` podporující všechny typy karet včetně vlastních pravidel a spellů.
  - Dynamický editor položek (`Traits`, `Actions`…) pro stat blocky, výběr propojeného stat blocku u NPC, interaktivní editor tabulky (`quickTable`) pro pravidla na DM Screen a Copy-on-Write ochrana při úpravě systémových SRD karet.
- **Obrazovky seznamu & detailu karet:**
  - `CardListView`: Znovupoužitelný seznam s filtry podle typu karty, edice (`2014` / `2024`) a fulltextovým filtrem (název, aliasy, tagy); klik otevře detail (`/cards/:cardId`), ikona tužky (`✏️`) otevře editor.
  - `CardsPage`: Globální knihovna karet s přepínačem *Globální kompendium* / *Všechny karty*.
  - `CardDetailPage`: Plnohodnotný detail karty s tlačítky *Připnout na DM Screen*, *Klonovat* (do Homebrew / kampaně), *Upravit* a *Smazat*.
  - Oživena záložka **Karty kampaně** v `CampaignDetailPage` včetně zakládání karet přímo do dané kampaně.
- **Navigace & Vyhledávání:**
  - Breadcrumbs v `TopActionBar` zobrazují i aktuálně otevřenou/editovanou kartu.
  - Rychlé vyhledávání (`Ctrl+K`) nově prohledává i všechny karty včetně CZ/EN aliasů.

---

## [Milník 1] — Základ aplikace, databáze, navigace & Nastavení (2026-11-29)

### Přidáno
- **Datový model (`src/types/models.ts`):** Kompletní TypeScript rozhraní pro `Campaign`, `Session`, `SessionRuntimeState` (včetně přípravy pro `CombatState`), polymorfní `Card` (`monster`, `spell`, `npc`, `location`, `item`, `rule`, `note`), `DmScreenPin`, `RulePack`, `AppSettings` a `BackupFile`.
- **Lokální databáze IndexedDB (`src/db/database.ts`, `src/db/repositories.ts`):** Dexie.js schéma (`campaigns`, `sessions`, `sessionRuntime`, `cards`, `rulePacks`, `dmScreenPins`) + CRUD operace pro kampaně a sessions (včetně kaskádového mazání, přečíslování pořadí a automatického založení výchozí session pro oneshot).
- **AppShell & Navigace (`src/components/layout/`):**
  - Trvalý horní **Action Bar** s kontextovými breadcrumbs, rychlým hledáním (`Ctrl+K` — zatím přes kampaně a sessions), tlačítkem **DM Screen** (připraveno pro Milník 5) a indikátorem aktivního Wake Locku.
  - Vysouvací levá navigace (`Kampaně & Oneshots`, `Karty & Pravidla`, `Nastavení`).
- **Téma & Screen Wake Lock (`src/store/useSettingsStore.ts`, `src/hooks/useWakeLock.ts`, `src/hooks/useThemeSync.ts`):**
  - Přepínání mezi teplým světlým „papírovým“ režimem, tmavým režimem a systémovým tématem (bez probliknutí při načtení).
  - Nativní **Screen Wake Lock API** s režimy `Vypnuto` / `Jen během session` *(výchozí)* / `Vždy zapnuto` a automatickým obnovením po návratu do okna.
- **Obrazovky Milníku 1 (`src/pages/`):**
  - `CampaignsPage`: Přehled kampaní a oneshotů, modal pro založení/úpravu, mazání s potvrzením.
  - `CampaignDetailPage`: Detail kampaně se záložkami *Sessions* a *Karty kampaně*, řazení sessions, klik na session otevře čtecí režim (`Play`), ikona tužky (`✏️`) otevře editaci (`Edit`).
  - `SessionPlayPage`: Čisté plátno „papíru se scénářem“ s nastavitelnou velikostí písma a pravým proužkem „Na stole“ připraveným pro Milník 4.
  - `SessionEditPage`: Dočasný textový editor session (v Milníku 3 bude nahrazen TipTap WYSIWYG editorem s `@pilulkami`).
  - `SettingsPage`: Kompletní nastavení vzhledu, velikosti písma, Wake Locku, výchozí edice a živé statistiky lokální databáze.
  - `CardsPage`: Vstupní obrazovka připravená pro Milník 2.

---

## [Init] — Příprava projektu & analýza (2026-11-29)

- Vytvořena koncepční a architektonická dokumentace (`docs/01` až `docs/04`).
- Surové D&D 5e SRD 2014 & 2024 podklady přesunuty do `data/srd-raw/` (ignorováno v `.gitignore`).
- Inicializován projekt React 19 + TypeScript + Vite + Tailwind CSS v4 + `vite-plugin-pwa` + Dexie + Zustand + React Router + TipTap + Lucide Icons.
- Inicializován lokální git repozitář na větvi `main`.

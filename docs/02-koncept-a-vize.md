# DM Tools — Koncept, vize a směr aplikace

Tento dokument vychází z [prvotní analýzy](01-analyza-konceptu.md) a upřesněných požadavků. Definuje jasný produktový koncept, strukturu dat, UX pro PC i tablet a postupnou roadmapu po fázích.

---

## 1. Vize a základní pilíře

**DM Tools** je osobní offline-first PWA nástroj pro Dungeon Mastera v D&D 5e (2014 i 2024), navržený pro workflow **příprava na PC → vedení hry na tabletu**.

Hlavní principy:
1. **Stručný scénář v popředí, detaily bokem:** Session je čistý, přehledný dokument. Veškeré stat blocky, NPC, lokace, itemy i pravidla žijí jako samostatné karty otevírané v bočním panelu bez ztráty kontextu v textu.
2. **Dva jasné režimy práce:** Rychlé psaní a prolinkování v editoru (PC) vs. dotykově přívětivý, nerušivý čtecí a interaktivní režim u stolu (Tablet).
3. **Nativní podpora D&D 5e (2014 & 2024) v CZ/EN mixu:** Rozhraní a příběhové poznámky v češtině, herní mechaniky a terminologie (atributy, skilly, spelly, stavy) v angličtině.
4. **Hybridní obsah:** Aplikace umí načíst předpřipravený/importovaný základ pravidel (SRD 2014/2024 + DM Screen) v našem otevřeném formátu (JSON/MD) a cokoliv z něj libovolně upravit, naklonovat nebo doplnit o homebrew.
5. **Architektura připravená na živé hraní:** První verze řeší dokonale fungující jádro (dokument + karty + pravidla), ale datový model od začátku odděluje *definici karet* od *živého stavu session*, aby šlo v další fázi čistě přidat sledování HP, iniciativy a stavů bez přepisování jádra.

---

## 2. Typické workflow uživatele

```
[PC — Příprava]                                  [Tablet — Hraní u stolu]
1. Založím Kampaň / Oneshot (zvolím 5e 2014/24)  5. Otevřu PWA na tabletu (funguje offline)
2. Píšu stručný scénář session (WYSIWYG editor)  6. Importuji soubor z Google Disku
3. Přes `@` vkládám odkazy na karty a pravidla   7. Přepnu do Play módu (bez vyskakování klávesnice)
   (neexistující kartu založím rovnou za běhu)   8. Čtu scénář vlevo, tapnutím otevírám karty vpravo
4. Exportuji zálohu na Google Disk               9. Po hře dopíšu rychlé poznámky / exportuji zpět
```

---

## 3. Informační architektura a datový model

Aplikace odděluje **tři vrstvy dat**, aby bylo jasné, co platí jen pro jednu session, co pro celou kampaň a co pro všechny hry:

```
┌────────────────────────────────────────────────────────────────────┐
│ 1. GLOBÁLNÍ KOMPENDIUM & DM SCREEN (napříč všemi kampaněmi)       │
│    • Rule Packs: 5e-2014, 5e-2024, vlastní Homebrew balíčky       │
│    • Typy: Monster, Spell, Item, Rule, Condition, Reference Table │
│    • DM Screen: připnuté tabulky a taháky (Cover, ceny, DC...)    │
└─────────────────────────────────┬──────────────────────────────────┘
                                  │ (odkaz / naklonování do kampaně)
┌─────────────────────────────────▼──────────────────────────────────┐
│ 2. KAMPAŇ / ONESHOT (Obálka)                                       │
│    • Metadata: název, typ (kampaň / oneshot), ruleset (2014/2024) │
│    • Knihovna karet kampaně:                                      │
│      - NPC, Lokace, Itemy, Vlastní/upravení Monsters, Lore/Frakce │
│    • Seznam Sessions (u oneshotu 1 výchozí session)               │
└─────────────────────────────────┬──────────────────────────────────┘
                                  │
┌─────────────────────────────────▼──────────────────────────────────┐
│ 3. SESSION                                                         │
│    • Scénář (Rich-Text JSON dokument s inline odkazy na karty)    │
│    • Session Runtime State (oddělený živý stav pro hraní):        │
│      - MVP: odškrtané scény/úkoly, rychlý scratchpad ze hry       │
│      - Fáze 2: aktivní combat (iniciativa, HP instancí, stavy)    │
└────────────────────────────────────────────────────────────────────┘
```

### Taxonomie karet (Typy a vzhled)

Každý typ karty má vlastní barvu/ikonu u inline odkazu (`@pilulka`), aby DM už při letmém pohledu na scénář věděl, co je co:

| Typ karty | Barva / role (návrh) | Struktura obsahu |
| :--- | :--- | :--- |
| **Monster / Stat Block** | Červená | Strukturovaný D&D 5e stat block (AC, HP, Speed, 6 atributů, Saves, Skills, Senses, Languages, CR, Traits, Actions, Bonus Actions, Reactions, Legendary Actions) + volná poznámka DM |
| **NPC** | Modrá | Stručná hlavička (rasa, role, lokace, případně odkaz na Stat Block) + strukturované sekce (Vzhled & hlas, Motivace, Tajemství) + volný text |
| **Location** | Zelená | Krátký popis pro hráče (Read-aloud), klíčové prvky / pasti / tajemství pro DM, prolinkované NPC a příšery v lokaci |
| **Item** | Žlutá / Zlatá | Rarity, typ, Attunement, cena/váha, mechanický efekt + lore |
| **Spell** | Fialová | Level, škola, Casting Time, Range, Components, Duration (Concentration), popis + Higher Levels |
| **Rule / Condition** | Šedá / Neutrální | Název (EN + volitelný CZ alias), kategorie, stručné shrnutí + přesné pravidlo / tabulka |
| **Note / Lore** | Tyrkysová | Volný dokument (frakce, zápletky, hádanky, časová osa) |

> **Křížové prolinkování:** Odkazy na karty nefungují jen ze session dokumentu, ale i **z jedné karty na druhou** (např. karta *Hospoda U Zeleného draka* odkazuje na `@Hostinský Borin`, karta *NPC* odkazuje na stat block `@Veteran` a předmět `@Klíč od sklepa`).

---

## 4. Návrh UX: Vrstvy aplikace & Metafora DM stolu (PC vs. Tablet)

Aplikace má jasnou hierarchii vrstev a stálou horní lištu (**Action Bar**) s vysouvací navigací, která je dostupná **hned po otevření aplikace** (ještě před vstupem do konkrétní kampaně — DM tak může okamžitě vyhledat pravidlo, kouzlo nebo otevřít DM Screen).

### Hierarchie vrstev (Obrazovky)

1. **Seznam kampaní / oneshotů:** Vstupní přehled všech kampaní a oneshotů (se štítkem edice `2014` / `2024`).
2. **Detail kampaně (Seznam sessions + Knihovna karet kampaně):**
   - Přehled sessions v kampani — **klik na session** ji rovnou otevře v čistém čtecím režimu (*Play*), **ikona tužky (`✏️`)** vedle session otevře režim editace (*Edit*).
   - Oddělením vstupu do editace na úroveň seznamu sessions zůstává samotný scénář při hře čistý bez nechtěného přepínání a vyskakování klávesnice na tabletu.
3. **Obsah session (DM stůl):** Hlavní plátno („papír se scénářem“), pravý proužek „Na stole“ a plovoucí karty.
4. **Celoobrazovkové režimy z Action Baru (rozšiřitelné):**
   - V MVP: **DM Screen** (nástěnka připnutých pravidel) a **Globální vyhledávání**.
   - Ve Fázi 2: **Combat režim** — přepne hlavní plochu ze scénáře na plnohodnotný velký bojový pohled (iniciativa, HP, stavy, stat blocky), protože ve floating okně by byl boj příliš stísněný.

### Hlavní layout při hraní session (Desktop a Tablet na šířku)

```
┌─────────────────────────────────────────────────────────────────────────┐
│ [☰ Navigace]  [🔍 Hledat (Karty / Sessions / Pravidla)]                 │
│               [🛡️ DM Screen]   [(Fáze 2) ⚔️ Combat]                     │
├──────────────────────────────────────────────────────────┬──────────────┤
│                                                          │ NA STOLE (3) │
│   ## 1. Příchod do mlýna                                 │ ──────────── │
│   ┌─ Read-aloud ──────────────────────────────────────┐  │ 🔴 Goblin    │
│   │ Kolo mlýna skřípe v husté mlze…                   │  │ 🟡 Healing P.│
│   └───────────────────────────────────────────────────┘  │ ⚪ Half Cover│
│                                                          │              │
│   - Hlídají 2x [@Goblin]      ┌─ 🔴 GOBLIN (2014) ──📌×┐ │              │
│   - Za vozem [#Half Cover]    │ AC 15 │ HP 7 │ 30 ft   │ │              │
│   - V sudu je [@Healing P.]   │ STR 8  DEX 14  CON 10  │ │              │
│   - [ ] Našli tajný vchod     │ Actions: Scimitar +4…  │ │              │
│                               └────────────────────────┘ │              │
│                                                          │ [Vyčistit]   │
└──────────────────────────────────────────────────────────┴──────────────┘
```

### Klíčové UX prvky

1. **Horní Action Bar (vždy viditelný už od obrazovky Kampaní):**
   - **Navigace (`☰`):** Vysouvací levé menu pro rychlý skok na Kampaně, Knihovnu karet, Globální kompendium (Pravidla / Spelly / Bestiář) a Import/Export.
   - **Rychlé vyhledávání (`🔍` / `Ctrl+K`):** Okamžitý fulltext napříč všemi vrstvami:
     - *Karty kampaně* (NPC, lokace, itemy…),
     - *Texty všech sessions* (včetně dřívějších sessions — s náhledem úryvku kontextu, aby šlo rychle najít minulou událost nebo jméno bez opuštění aktuální session),
     - *Pravidla & Kompendium* (monstra, kouzla, stavy, pravidla).
   - **DM Screen (`🛡️`):** Otevře rychlou nástěnku připnutých oblíbených pravidel a tabulek (viz sekce 5).
   - **Přepínač na Combat režim (`⚔️`, Fáze 2):** Přepne hlavní obrazovku mezi scénářem a plnohodnotným bojovým režimem bez ztráty rozdělaného boje či pozice ve scénáři.

2. **Pravý proužek „Na stole“ (Active Tray) + Plovoucí karty (Floating Cards):**
   - **1-tap interakce bez zbytečného klikání:** Kliknutí/tapnutí na `@pilulku` ve scénáři **okamžitě zobrazí plovoucí kartu A ZÁROVEŇ ji přidá do pravého proužku „Na stole“** (pokud tam ještě není). Karta je tak po ruce po celou scénu a kdykoli ji z proužku jedním tapnutím znovu vyvoláš.
   - **Chytré chování plovoucích oken (PC i Tablet):**
     - Otevřená karta se chytře napozicuje nad pravou část scénáře (aby zakrývala minimum textu).
     - **Rychlý náhled (výchozí):** Tapnutí mimo kartu (zpět do scénáře) kartu ladně zavře, ale zůstává připravená v pravém proužku „Na stole“.
     - **Připnutí na plochu (`📌`) / Přetažení:** Chycením za hlavičku lze kartu volně posunout po obrazovce (myší i prstem); posunutím nebo kliknutím na `📌` se „připne na stůl“, takže zůstane otevřená i při scrollování scénáře. Vedle sebe tak může plavat i více karet najednou.
     - Křížové odkazy fungují i uvnitř plovoucí karty (klik na `@Spell` uvnitř stat blocku otevře kartu kouzla a přidá ji na stůl).
     - Tlačítko **Vyčistit** v pravém proužku po skončení scény uvolní stůl pro další scénu.

3. **Editor ve stylu Google Docs / Notion (TipTap / ProseMirror):**
   - Otevírá se přes ikonu tužky (`✏️`) na seznamu sessions (případně tlačítkem v detailu kampaně).
   - Nadpisy, odrážky, checkboxy (odškrtávání stop/scén), tabulky a speciální DM bloky (**Read-aloud box**, sbalitelná **DM poznámka**).
   - **Rychlé linkování přes `@` (nebo `[[`):** Začneš psát `@gob` → nabídne karty z kampaně i globálního kompendia (s předností pro edici kampaně). Neexistující kartu lze z menu rovnou založit (`+ Vytvořit novou kartu…`).
   - **Čtecí režim session (optimalizováno pro tablet):** Výchozí pohled po otevření session — editor běží v uzamčeném režimu (`editable: false`), na tabletu nevyskakuje softwarová klávesnice a `@pilulky` mají pohodlnou dotykovou plochu.

---

## 5. Pravidla, edice 2014 / 2024 a DM Screen

### Řešení dvou edic (5e 2014 vs. 5e 2024)
- Každá kampaň má nastavenou výchozí edici (`5e-2014` nebo `5e-2024`).
- **Startovní referenční edice:** Jako první datový balíček připravíme a odladíme **D&D 5e 2014 (SRD 5.1, CC-BY-4.0)**, s datovým modelem od začátku plně připraveným na souběžnou podporu **2024 (SRD 5.2)**.
- Globální kompendium drží datové balíčky (**Rule Packs**) označené edicí (`srd-2014`, `srd-2024`, `homebrew`). Při vyhledávání a linkování v kampani má přednost edice kampaně, s možností sáhnout i do druhé (se štítkem `2014` / `2024`).

### Hybridní správa obsahu
- **Import / Konvertor:** Čitelné JSON/MD schéma pro Rule Packs + konvertor pro převod veřejných SRD podkladů do našeho formátu.
- **Editace a Homebrew:** Jakoukoli kartu z kompendia lze jedním klikem **upravit nebo naklonovat** do kampaně nebo do globálního homebrew balíčku.

### DM Screen jako „Připnuté na Start“
DM Screen není pevná nezměnitelná stránka, ale **osobní nástěnka oblíbených pravidel a karet** (podobně jako připnuté dlaždice ve Start menu):
- Jakoukoli kartu pravidla, stavu, tabulky nebo vlastního house rule lze jedním klikem **připnout na DM Screen** (a libovolně si dlaždice přeskládat či odepnout).
- Aplikace nabídne **rozumnou výchozí sadu připnutých dlaždic**, která pokrývá klasický zadní DM Screen:
  - **Combat & Actions:** Actions in Combat, Cover (Half / Three-Quarters / Total), Grappling & Shoving, Obscurement & Vision, Concentration, Falling.
  - **Conditions:** Přehled stavů (Blinded, Charmed, Exhaustion, Grappled, Prone, Restrained, Stunned…).
  - **Checks & DC:** Typical DC (5–30), Skills & Abilities, Passive Checks.
  - **Cestování & Odpočinek:** Travel Pace, Light Sources, Short & Long Rest.
  - **Ceny & Ekonomika:** Lodging & Meals, Services, základní výbava, Healing Potions.
- Krátká pravidla a malé tabulky se zobrazí rovnou čitelně jako kompaktní dlaždice na nástěnce; u delších karet tapnutí otevře plovoucí okno s celým detailem.

---

## 6. Technologický směr (předběžně)

- **Frontend:** React + TypeScript + Vite + PWA (`vite-plugin-pwa` pro plný offline běh a instalaci na tablet).
- **Editor:** TipTap (ProseMirror) — WYSIWYG ve stylu Google Docs + vlastní inline uzly pro odkazy na karty a DM bloky.
- **Lokální úložiště:** IndexedDB (přes `Dexie.js`) — rychlé lokální dotazování, plně offline, bez potřeby backendu.
- **Přenášení dat (PC ↔ Tablet):**
  - *Fáze 1:* Export / Import celého stavu nebo vybrané kampaně do souboru (`.json` / `.zip`), který uložíš na Google Disk.
  - *Fáze 3:* Volitelné přímé napojení na Google Drive API z prohlížeče (synchronizace jedním klikem bez vlastního serveru).

---

## 7. Roadmapa po fázích

### Fáze 1 — MVP (Funkční jádro)
Cíl: Být schopný kompletně připravit oneshot na PC, přenést ho na tablet a pohodlně ho z něj odvést u stolu.
- Správa kampaní / oneshotů (včetně volby edice `5e-2014` / `5e-2024`, výchozí pro start je 2014) a jejich sessions.
- **Plátno „papír se scénářem“** + WYSIWYG editor (TipTap) s `@` prolinkováním karet, tvorbou karet za běhu, *Read-aloud* boxy a checkboxy.
- **Pravý proužek „Na stole“ + Plovoucí karty (Floating Cards):** 1-tap otevření detailu + automatické přidání do proužku, možnost posouvat a připínat více oken nad scénářem, křížové odkazy mezi kartami.
- **Horní lišta Quick Actions:**
  - Globální fulltextové vyhledávání (`Ctrl+K` / lupa) napříč **kartami, texty dřívějších sessions i pravidly**.
  - **DM Screen** ve stylu připnutých dlaždic („Start menu“ oblíbených pravidel) s výchozí 5e sadou a možností připínat/odepínat vlastní karty.
  - Přepínač **Edit (PC)** vs. **Play (Tablet)**.
- CRUD pro všechny typy karet (lehká struktura + volný text u NPC/Lokace/Itemu, plný 5e stat block u Monster/Spell).
- Importovaný SRD 5e 2014 základ (s architekturou připravenou pro 2024) + možnost upravovat/klonovat a přidávat vlastní homebrew.
- Offline PWA + Export / Import dat (soubor přes Google Disk).

### Fáze 2 — Živé vedení hry u stolu (Interactive Play)
Cíl: Úplně odbourat papír a tužku při boji a hraní na tabletu.
- **Encounter / Combat Tracker** jako speciální plovoucí / přichytitelný panel (přidání příšer jedním klikem ze stat blocku nebo z pravého proužku „Na stole“).
- **HP & Condition tracking** pro jednotlivé instance monster (např. *Goblin #1, #2, #3*), rychlé tlačítko `-damage / +heal`, sledování *Concentration* a *Recharge*.
- **Initiative tracker** (řazení pořadí, přepínání kola, vložení PC z karty družiny).
- **Session Scratchpad:** rychlý poznámkový blok přímo v Play módu (improvizovaná jména NPC, co družina slíbila) oddělený od hlavního scénáře.
- Volitelný jednoduchý **Dice Roller** (klik na útok/damage ve stat blocku rovnou hodí kostkou).

### Fáze 3 — Komfort a rozšíření
- **1-click Google Drive Sync** přímo v aplikaci (bez ručního stahování/nahrávání souboru).
- **Přehled družiny (Party Bar):** kompaktní lišta s postavami hráčů (AC, Passive Perception, HP, jazyky, důležité pasivky).
- **Obrázky a mapy na kartách** (např. portrét NPC, půdorys dungeonu jako reference na kartě lokace).
- Export session / kampaně do Markdownu nebo PDF.

---

## 8. Další krok

Koncept a UX směr jsou ujasněné. Jako další krok (stále před psaním kódu) můžeme zpracovat:
1. **Datový model & Formát Rule Packs (`docs/03-datovy-model-a-architektura.md`)** — přesná TypeScript rozhraní pro Kampaně, Sessions, všechny typy karet, Session Runtime State, DM Screen piny a import/export formát.
2. **Architektura aplikace & plán implementace MVP** — struktura složek, stavový management, fungování TipTap `@` pilulek, správce plovoucích karet a fulltextového vyhledávání.

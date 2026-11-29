# DM Tools — Prvotní analýza konceptu

Tento dokument zachycuje výchozí analýzu nápadu na aplikaci **DM Tools**, identifikuje hlavní problémy při přípravě a vedení D&D her, rozkládá koncept do základních pilířů a otevírá klíčové otázky, které je potřeba rozhodnout před návrhem architektury a MVP.

---

## 1. Jádro problému (Proč aplikace vzniká)

Při přípravě a vedení D&D (zvlášť u oneshotů a svižných sezení) naráží DM na přirozený rozpor mezi dvěma potřebami:

1. **Přehledný, stručný scénář („flow“):** Během hry potřebuje DM jedním pohledem vidět, co se v dané scéně děje, jaké jsou klíčové body, záchytné otázky a možnosti, kam se hráči mohou vydat. Dlouhý text zdržuje a rozbíjí tempo hry.
2. **Okamžitý přístup k hlubokým detailům:** Ve chvíli, kdy hráči osloví NPC, vstoupí do místnosti, najdou předmět nebo spustí boj, potřebuje DM během vteřiny stat block, popis lokace, vlastnosti itemu nebo konkrétní pravidlo (např. *Half Cover*, stav *Grappled*, cenu noclehu).

**Kde dnes běžné nástroje selhávají:**
- **Běžné dokumenty (Google Docs, Word, PDF):** Buď je vše v jednom proudu textu (nepřehledné), nebo má DM otevřených 10+ záložek a neustále přepíná kontext.
- **Univerzální znalostní báze (Obsidian, Notion):** Výborné na prolinkování, ale vyžadují ruční stavbu šablon, chybí jim přirozené oddělení režimu *Příprava vs. Hraní u stolu* a nemají vestavěný „DM Screen“ ani strukturované D&D karty (např. stat blocky).
- **Velké kampaně / VTT (World Anvil, Foundry, Roll20):** Příliš těžkopádné pro rychlou přípravu oneshotu a fyzické (nebo divadlo-mysli) hraní.

---

## 2. Hlavní pilíře konceptu

Aplikace by měla stát na třech propojených pilířích a jedné klíčové UX myšlence: **nikdy neztratit místo v hlavním textu při prohlížení detailu**.

### A. Struktura obsahu (Doménový model)

```
Kampaň / Oneshot (Obálka)
├── Knihovna karet kampaně (sdílená napříč všemi sessions)
│   ├── NPC
│   ├── Lokace / Místa
│   ├── Stat blocky (Příšery / Nepřátelé)
│   ├── Itemy (Předměty, poklady, stopy)
│   └── Obecné poznámky / Lore / Frakce
└── Sessions (1 pro oneshot, N pro kampaň)
    └── Stručný dokument session (obsahuje odkazy na karty i na globální pravidla)

Globální knihovna (sdílená napříč všemi kampaněmi)
├── Pravidla (definice, stavy, mechaniky — nahrané/importované)
├── DM Screen taháky (Cover, ceny, DC tabulky, akce v boji, světlo, pády...)
└── Globální šablony / Bestiář (např. SRD monstra a itemy k opakovanému použití)
```

> **Zjednodušení:** *Oneshot* a *Kampaň* nepotřebují dva různé datové typy — oneshot je technicky jen kampaň s jednou session (případně se zjednodušeným zobrazením, které rovnou otevře tu jedinou session).

### B. Klíčový princip UI: „Osnova vlevo, detaily bokem“

```
┌──────────────────────────────────┬──────────────────────────────┐
│  HLAVNÍ DOKUMENT SESSION         │  BOČNÍ PANEL (KARTY / REF)   │
│                                  │                              │
│  ## Scéna 2: Přepadení na mostě  │  [Goblin Boss ×] [Cover ×]   │
│  - Mlha, viditelnost 30 ft       │  ──────────────────────────  │
│  - 3x [@Goblin] + [@Goblin Boss] │  GOBLIN BOSS                 │
│  - Za zídkou mají [#Half Cover]  │  AC 17 | HP 21 | Speed 30 ft │
│  - U sebe mají [@Dopis cechu]    │  STR 10 DEX 14 CON 10 ...    │
│                                  │  Actions: Scimitar (+4)...   │
│  [Rychlé poznámky ze hry...]     │                              │
├──────────────────────────────────┴──────────────────────────────┤
│  Spodní / horní lišta: [Ctrl+K Hledat pravidlo/kartu] [DM Screen]│
└─────────────────────────────────────────────────────────────────┘
```

- Kliknutí na odkaz v textu **nepřesměruje** DM pryč ze session — otevře kartu v bočním panelu.
- Možnost mít otevřených / připnutých více karet vedle sebe nebo v záložkách (např. v boji 2 typy příšer + pravidlo *Cover*).
- Rychlé globální vyhledávání (`Ctrl+K`) do pravidel, DM screenu i karet kampaně.

### C. Dva režimy práce: Příprava vs. Hraní u stolu

| Aspekt | Režim Přípravy (Prep) | Režim Session (Live Play) |
| :--- | :--- | :--- |
| **Cíl** | Rychle sepsat osnovu a naklikat karty | Číst bez rušení, bleskově otvírat detaily |
| **Editor** | Plné psaní, vkládání odkazů (např. `@` nebo `[[`), tvorba karet „za běhu“ | Read-only (nebo minimalistický) text, aby si DM omylem nepřepsal scénář |
| **Poznámky** | Strukturování scén | Rychlý „scratchpad“ (poznámky ze hry, improvizovaná jména) |
| **DM Screen** | Prolinkování pravidel do scén | Okamžitý overlay / záložka s tabulkami a pravidly |

---

## 3. Pravidla a DM Screen (Data a legální stránka)

Jedna z nejsilnějších částí nápadu je mít pravidla a DM Screen přímo v aplikaci. Je potřeba rozlišit dva zdroje:

1. **Otevřená data (SRD):**
   - Pro D&D 5e (2014 i 2024 / 5.2) existuje **SRD pod licencí CC-BY-4.0**. To legálně umožňuje přibalit nebo jedním klikem importovat základní pravidla, stavy (*Conditions*), základní výbavu a ceny, akce v boji, pravidla pro *Cover*, základní kouzla i stovky monster.
2. **Vlastní / importovaná pravidla uživatele:**
   - Pravidla mimo SRD (rozšiřující příručky, vlastní homebrew pravidla, případně české překlady nebo jiný systém typu Dračí hlídka / Pathfinder) si uživatel může **nahrát sám** — například jako sadu Markdown souborů nebo JSON balíček („Rule Pack“).

**Poznámka k jazyku:** Čeští DM velmi často píšou příběh česky, ale herní mechaniky používají v angličtině (*Half Cover*, *Saving Throw*, *AC*, *Short Rest*). Vyhledávání a aliasy karet (např. karta *Half Cover* s aliasem *Poloviční krytí*) tohle elegantně vyřeší.

---

## 4. Technologické zhodnocení (PWA: React + Vite + TypeScript)

Předběžná volba **PWA (React + Vite + TS)** dává pro tento projekt velký smysl:

**Silné stránky:**
- **Offline-first:** Aplikace funguje u stolu bez internetu (chata, klubovna, sklep).
- **Rychlost a nulová režie na backend:** Všechna data mohou žít lokálně v prohlížeči (**IndexedDB**, např. přes `Dexie.js`), takže aplikace reaguje okamžitě a v první fázi nepotřebuje žádný server ani účty.
- **Portabilita dat:** Export/import kampaně nebo celé zálohy do jednoho JSON/ZIP souboru řeší zálohování i sdílení oneshotu s jiným DM.
- **Instalovatelnost:** Na notebooku i tabletu se chová jako samostatná desktop/tablet aplikace.

**Věci ke zvážení předem:**
- **Více zařízení (PC na přípravu -> tablet/notebook u stolu):** Čistě lokální PWA se sama nesynchronizuje. V MVP stačí ruční export/import (nebo napojení na souborový systém / složku na disku / Google Drive), později lze přidat volitelný cloud sync.
- **Responzivita:** Layout *Dokument + Boční karty* exceluje na desktopu a tabletu na šířku. Na mobilu bude potřeba boční panel řešit jako vysouvací šuplík (drawer / bottom sheet).
- **Rich Text vs. Markdown editor:** Zásadní rozhodnutí pro UX odkazů na karty. Blokový/WYSIWYG editor (např. TipTap / ProseMirror) umožňuje krásné interaktivní „pilulky“ odkazů (`@Goblin`), zatímco čistý Markdown je jednodušší na implementaci a přenositelnost.

---

## 5. Rizika a „Scope Creep“ (Čemu se zezačátku vyhnout)

Nástroje pro DM snadno nabobtnají do obřího projektu, který se nikdy nedodělá. Pro zdravý směr je dobré si předem říct, co **není** cílem první verze:

- **Není to VTT (Virtual Tabletop):** Žádné battle mapy, tokeny, fog of war.
- **Není to správce postav hráčů (Character Sheet):** Max. jednoduchá karta se základními údaji o družině (AC, Passive Perception, jména).
- **Pokročilý combat / initiative tracker, soundboard, generátor obsahu:** Dají se přidat později jako volitelné nástroje, pokud jádro (Dokument + Karty + DM Screen) bude fungovat bezchybně.

---

## 6. Otevřené otázky pro ujasnění směru

Než sepíšeme finální koncept a návrh MVP, je potřeba si ujasnit několik klíčových bodů:

1. **Kdo je hlavní uživatel a na čem hraje?**
   - Děláš to primárně pro sebe (a svůj styl vedení), nebo výhledově i pro širší komunitu?
   - Na jakém zařízení typicky připravuješ a na jakém vedeš hru (notebook, tablet, PC + mobil)?
2. **Jaká edice / systém a jazyk?**
   - Čistě D&D 5e (2014 / 2024), nebo chceš, aby to bylo spíš systémově nezávislé (obecné karty + volitelný D&D 5e balíček)?
   - V jakém jazyce bude rozhraní a pravidla (česky, anglicky, nebo CZ rozhraní + EN pravidlové termíny)?
3. **Jak moc interaktivní mají být karty při hře?**
   - Stačí čistě čtecí reference (stat block, popis NPC, pravidlo), nebo chceš přímo při hře v kartách i něco měnit (např. odečítat HP příšerám, odškrtávat kouzla/použití, házet kostkou kliknutím na útok)?
4. **Jak si představuješ psaní session dokumentu?**
   - Preferuješ spíš moderní editor ve stylu Notion / Google Docs (kde napíšeš `@` a vybereš kartu), nebo čistý Markdown s náhledem?
5. **Jak si představuješ „nahrání pravidel“?**
   - Chceš mít v aplikaci už hotový předpřipravený D&D 5e SRD základ + DM Screen, nebo spíš nástroj, kam si nahraješ vlastní soubory (PDF / Markdown / JSON)?
6. **Synchronizace mezi zařízeními:**
   - Stačí pro první verzi lokální uložení v prohlížeči + export/import souboru, nebo nutně potřebuješ automatickou synchronizaci mezi více zařízeními hned od začátku?

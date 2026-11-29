# DM Tools — Interní Changelog

Průběžný záznam postupu vývoje aplikace podle milníků definovaných v [03-datovy-model-a-architektura.md](03-datovy-model-a-architektura.md).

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

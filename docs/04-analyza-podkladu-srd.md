# DM Tools — Analýza stažených SRD podkladů (`2014` & `2024`)

Analýza souborů nahraných ve složce `src/` (jedná se o otevřená data z **5e-bits / 5e-database**, tedy oficiální D&D 5e SRD 5.1 a SRD 5.2 pod licencí **CC-BY-4.0**).

---

## 1. Verdikt: Bude to stačit?

**Ano — na 90 % potřeb DM Tools je to vynikající, čistý a strukturovaný základ!**

Máš k dispozici kompletní JSON databázi pro obě edice (2014 i 2024) s celkem přes **2 500 použitelnými záznamy** (monstra, kouzla, magické předměty, vybavení s cenami, stavy a pro 2014 i kompletní sekce pravidel v Markdownu).

Současně analýza ukázala **3 konkrétní mezery**, se kterými je dobré počítat dopředu:
1. **Ve složce `2024` chybí soubory `5e-SRD-Rules.json` a `5e-SRD-Rule-Sections.json`** (textová pravidla typu *Cover*, *Actions in Combat*, *Movement*). Monstra, spelly, itemy, stavy (Conditions), jedy a Weapon Mastery tam ale jsou kompletní.
2. **Dlouhé texty vs. stručný DM Screen:** Soubor `2014/5e-SRD-Rule-Sections.json` má výborné a kompletní texty pravidel (včetně tabulek *Typical DC*, *Travel Pace*, *Object AC & HP*), ale některé sekce mají 6 000–17 000 znaků. Pro **dlaždice na DM Screenu** proto bude ideální mít vedle plných pravidel i **sadu cca 12–15 ručně učesaných „rychlých taháků“** (kompaktní tabulky: *Cover, Typical DC, Travel Pace, Light Sources, Lodging & Meals, Services, Object AC/HP, Exhaustion*).
3. **Obsah mimo SRD (PHB / MM / DMG / rozšiřující knihy):** SRD z licenčních důvodů neobsahuje některé proprietární příšery (např. *Beholder*, *Mind Flayer*) ani všechny spelly/itemy mimo SRD. To ale přesně řeší náš **hybridní model** (vlastní editor karet + homebrew balíčky).

---

## 2. Přehled souborů a mapování na naše karty

Ne všechny soubory z 5e-database je nutné konvertovat jako karty (např. `Levels`, `Features` nebo `Proficiencies` slouží spíš pro tvorbu postav a jen by zahlcovaly DM vyhledávání). Níže je doporučené rozdělení na **3 priority**:

### Priorita A — Přímo konvertovat do `RulePack` karet (Jádro DM Tools)

| Zdrojový soubor | 2014 | 2024 | Cílový typ karty v DM Tools | Poznámka |
| :--- | :---: | :---: | :--- | :--- |
| `5e-SRD-Monsters.json` | 334 | 341 | `monster` | Kompletní stat blocky vč. AC, HP, atributů, akcí a CR |
| `5e-SRD-Spells.json` | 319 | 339 | `spell` | Level, škola, Casting Time, Range, Components, Concentration, Higher Levels |
| `5e-SRD-Magic-Items.json` | 362 | 262 | `item` | Magické předměty vč. rarity (u 2024 navíc i explicitní `attunement`) |
| `5e-SRD-Equipment.json` | 237 | 182 | `item` | Zbraně, zbroje, výbava, nástroje, koně/vozy — **včetně cen a vah** |
| `5e-SRD-Conditions.json` | 15 | 15 | `rule` (`category: 'condition'`) | Všech 15 stavů (Blinded → Exhaustion), ideální na DM Screen |
| `5e-SRD-Rule-Sections.json` | 33 | *chybí* | `rule` | Kompletní pravidla v Markdownu (`cover`, `actions-in-combat`, `ability-checks`, `movement`, `the-environment`, `resting`, `objects`, `traps`, `poisons`, `diseases`, `madness`…) |
| `5e-SRD-Poisons.json` | *(v rule-sections)* | 14 | `item` nebo `rule` | V 2024 samostatný čistý seznam jedů |

### Priorita B — Volitelné / doplňkové reference (přínosné pro DM, malý objem)

| Zdrojový soubor | 2014 | 2024 | Využití |
| :--- | :---: | :---: | :--- |
| `5e-SRD-Skills.json` | 18 | 18 | Rychlá reference dovedností a jejich atributů (případně jedna souhrnná karta pro DM Screen) |
| `5e-SRD-Weapon-Properties.json` | 11 | 10 | Reference vlastností zbraní (*Finesse*, *Heavy*, *Loading*, *Thrown*…) |
| `5e-SRD-Weapon-Mastery-Properties.json` | — | 8 | Novinka 2024 (*Cleave*, *Graze*, *Nick*, *Topple*, *Vex*…) — skvělé jako `rule` karty pro 2024 |
| `5e-SRD-Damage-Types.json` | 13 | 13 | Souhrnná karta nebo rychlé definice |
| `5e-SRD-Languages.json` | 16 | 19 | Jedna souhrnná referenční karta (Standard & Exotic Languages + skripty) |

### Priorita C — Pro MVP nekonvertovat (zbytečně by zahlcovaly DM vyhledávání)

- `Classes`, `Subclasses`, `Levels`, `Features`, `Races/Species`, `Subraces/Subspecies`, `Traits`, `Backgrounds`, `Feats`, `Proficiencies`, `Alignments`, `Ability-Scores`, `Magic-Schools`, `Equipment-Categories`, `Rules` (pouze rozcestník na `Rule-Sections`).
- *Poznámka:* Surové soubory si necháme v repozitáři bokem — pokud bys později chtěl třeba `Feats` nebo `Traits` přidat, konvertor je snadno přibere.

---

## 3. Zjištěné rozdíly ve schématech `2014` vs. `2024` (důležité pro konvertor)

Při kontrole JSON struktury se ukázaly drobné rozdíly, se kterými musí náš konverzní skript počítat:

| Entita | 2014 | 2024 | Řešení v konvertoru |
| :--- | :--- | :--- | :--- |
| **Spells** | Popis je v `desc` (pole stringů) | Popis je v `description` | Konvertor čte `desc ?? description` a normalizuje na jednotný RichText / Markdown |
| **Monsters** | Nemá samostatné pole `bonus_actions` ani `gear` | Má `bonus_actions` a `gear` | Naše `MonsterData` už s volitelným `bonusActions` počítá, `gear` přidáme do poznámky / traits |
| **Equipment** | Kategorie v `equipment_category` (objekt) | Kategorie v `equipment_categories` (pole) + `description` | Normalizovat obě varianty na `ItemData.category` |
| **Magic Items** | Attunement schované v textu `desc` | Má přímo pole `attunement` | U 2014 detekovat z prvního řádku `desc` („requires attunement“), u 2024 číst přímo |
| **Rule Sections** | 33 kompletních sekcí (Markdown) | Soubor chybí | Pro MVP použít 2014 pravidla + pro 2024 připravit/doplnit rozdílové taháky (např. *Exhaustion 2024*, *Grappled 2024*, *Surprise 2024*, *Weapon Mastery*) |

---

## 4. Doplňkové zdroje & „DM Screen Quick Pack“

Kromě automaticky zkonvertovaného SRD dává velký smysl vytvořit malý, námi kurátorovaný JSON soubor **`dm-screen-essentials-2014.json`** (cca 12–15 kompaktních karet s `quickTable` a CZ/EN aliasy), který se připne jako výchozí **DM Screen**:

1. **Cover** (Half +2, Three-Quarters +5, Total) — *aliasy: krytí, poloviční krytí*
2. **Actions in Combat** (Attack, Dash, Disengage, Dodge, Help, Hide, Ready, Search, Use an Object, Grapple, Shove)
3. **Conditions — Rychlý přehled** (kompaktní tahák + proklik na detail každého z 15 stavů ze SRD)
4. **Typical Difficulty Classes (DC 5–30)**
5. **Travel Pace & Movement** (Fast / Normal / Slow, Jumping, Difficult Terrain)
6. **Vision, Obscurement & Light Sources** (Torch, Lantern, Light cantrip, Dim Light, Darkness)
7. **Resting & Exhaustion** (Short/Long Rest, stupně 1–6 Exhaustion)
8. **Falling, Suffocating & Concentration** (1d6 / 10 ft, CON save DC 10 nebo půlka dmg)
9. **Object AC & HP** (podle materiálu a velikosti — přímo ze SRD `objects`)
10. **Standard Exchange Rates & Lifestyle Expenses** (cp/sp/ep/gp/pp + Wretched → Aristocratic — ze SRD)
11. **Lodging, Meals & Services** (běžné ceny v hospodě, stáj, doprava, nájemní pomocníci — stručný praktický tahák pro DM)
12. **Skills & Abilities** (přehled všech 18 skillů podle atributu)

### Kde případně sehnat další legální 2024 / 5e data do budoucna
- **Oficiální SRD 5.2 (2024) PDF/Markdown** od Wizards of the Coast (CC-BY-4.0) — pro doplnění chybějících 2024 textových pravidel (`Rules Glossary` z SRD 5.2 je fantastický zdroj přesně pro DM karty!).
- **Open5e API / repozitář** — otevřená 5e data vč. rozšiřujících CC/OGL bestiářů (např. Tome of Beasts), pokud bys někdy chtěl více monster mimo základní SRD.

---

## 5. Praktické doporučení k umístění souborů

Složku `src/` standardně používá **Vite + React** pro zdrojový kód aplikace (`src/App.tsx`, `src/pages/...`). Až budeme zakládat projekt, doporučuji přesunout stažené surové SRD podklady ze `src/2014` a `src/2024` do samostatné složky:

```
data/
└── srd-raw/
    ├── 2014/
    └── 2024/
```

Tím zůstanou surové podklady oddělené od kódu aplikace a náš konverzní skript (`scripts/build-rule-packs.ts`) z nich vygeneruje čisté, odlehčené balíčky do `public/rule-packs/srd-2014.json` a `public/rule-packs/srd-2024.json` pro přímé načtení v PWA.

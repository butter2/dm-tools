# DM Tools — Model karet a jednotná bojová mechanika (`CombatEffect`)

Tento dokument shrnuje finální, na reálných SRD 2014 datech ověřený model karet pro bojové a herní mechaniky v DM Tools.

---

## 1. Jasná hranice mezi typy karet

Aby se nikdy nemíchalo, co patří kam, každá karta má jednoznačnou odpovědnost:

| Typ karty | Kdy ji použít | Specifická metadata |
| :--- | :--- | :--- |
| **`creature`** (Postava / Tvor) | Jakékoli NPC, boss nebo příšera | Volitelný Roleplay + volitelné základní statistiky (vlastní nebo šablona) + napojené karty (`Item`, `Ability`, `Spell`, `Location`) |
| **`item`** (Předmět) | Fyzická věc, kterou lze vzít, koupit nebo ztratit (*Longsword*, *Flame Tongue*, *Potion of Healing*, *Chain Mail*, *Wand of Fireballs*) | Kategorie, Rarity, Attunement, Cost, Weight, Properties + volitelný **`CombatEffect`** |
| **`spell`** (Kouzlo) | Magické kouzlo (*Fireball*, *Fire Bolt*, *Hold Person*, *Cure Wounds*, *Fear*, *Misty Step*) | Level (0–9), School, Casting Time, Range, Components, Duration, Concentration/Ritual, Classes, Higher Levels + **`CombatEffect`** |
| **`ability`** (Schopnost / Akce) | Vrozená schopnost nebo přirozený útok tvora, který není fyzický item ani kouzlo (*Claws*, *Bite*, *Fire Breath*, *Frightful Presence*, *Multiattack*, *Pack Tactics*, *Parry*) | Slot (`Trait / Action / Bonus Action / Reaction / Legendary`), volitelné `Usage` (`Recharge 5–6`, `3/Day`) + volitelný **`CombatEffect`** |
| **`location`** (Lokace) | Místo, místnost, oblast | Oblast, Read-aloud, Tajemství & pasti + napojené `creature` a `item` karty |
| **`rule`** (Pravidlo) | Pravidla, Conditions, DM Screen tabulky | Kategorie + volitelná `quickTable` |
| **`note`** (Poznámka / Lore) | Frakce, zápletky, stopy, časové osy | Kategorie + volný text |

---

## 2. Společný stavebnicový blok `CombatEffect`

`Item`, `Spell` i `Ability` sdílejí **jednu jedinou strukturu `CombatEffect`**, složenou z 5 nezávislých, libovolně kombinovatelných částí:

1. **Dosah & Oblast (`reachOrRange`, `areaOfEffect`):**
   - Nezávislé na útoku i savu (takže *Fireball* má `Range: 150 ft.` + `Area: 20 ft. sphere` + *DEX Save*).
2. **Hod na útok (`attack` — volitelný):**
   - `kind`: `Melee Weapon` / `Ranged Weapon` / `Melee Spell` / `Ranged Spell`.
   - `mode: 'auto'`: vybere se atribut (`STR`, `DEX`, `Finesse`, `Spellcasting`…) + volitelný `magicBonus` (`+0` až `+3`). Na postavě se přepočítá jako `mod + PB + magicBonus`.
   - `mode: 'fixed'`: pevný `To Hit` bez přepočtu (např. `+7`).
3. **Záchranný hod (`save` — volitelný, kombinovatelný s útokem!):**
   - `targetSave`: `STR`..`CHA`, `onSuccess`: `half` / `none`.
   - `dcMode: 'auto'`: `8 + PB + mod` podle atributu postavy.
   - `dcMode: 'fixed'`: pevné DC (např. `DC 15` u *Wand of Fireballs* nebo *Wolf Bite*).
4. **Damage & Healing (`damageOrHeal[]` — seznam 0..N řádků):**
   - Každý řádek nese `dice`, `type` (13 damage typů nebo `healing`), checkbox `addAbilityMod` a `trigger` (`on-hit`, `on-failed-save`, `always`, `versatile-2h`).
5. **Aplikované kondice (`conditions[]`):**
   - Výběr z 15 oficiálních 5e kondic (`Blinded` → `Unconscious`). Na kartě se zobrazují jako štítky, které se automaticky prolinkují na kartu pravidla dané kondice, jakmile v databázi existuje.

---

## 3. Ověření na reálných SRD příkladech

- **`Fireball` (`spell`):** `Range 150 ft.` + `Area 20 ft. sphere` + `DEX save (half, auto Spellcasting)` + `8d6 fire (failed save)`.
- **`Giant Spider Bite` (`ability`, `Action`):** `Reach 5 ft.` + `Melee Weapon (DEX)` + `CON save (half, fixed DC 11)` + `1d8 + DEX piercing (on hit)` + `2d8 poison (failed save)` + `Conditions: Poisoned, Paralyzed`.
- **`Wolf Bite` (`ability`, `Action`):** `Reach 5 ft.` + `Melee Weapon (DEX)` + `STR save (negates, fixed DC 11)` + `2d4 + DEX piercing (on hit)` + `Condition: Prone`.
- **`Frightful Presence` (`ability`, `Action`):** `Range 120 ft.` + `WIS save (negates)` + `Condition: Frightened`.
- **`Flame Tongue` (`item`):** `Reach 5 ft.` + `Melee Weapon (STR)` + `1d8 + STR slashing (on hit)` + `2d6 fire (on hit)`.
- **`Potion of Healing` (`item`):** `Heal 2d4 + 2 (always)`.

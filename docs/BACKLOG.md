# DM Tools — Backlog & Nápady do budoucna

Seznam plánovaných funkcí a nápadů po dokončení Fáze 1 (MVP). Položky v sekci **K návrhu** zatím nemají finální specifikaci a před implementací je společně navrhneme.

---

## 1. Tisk & Export do PDF *(k návrhu)*
- **Motivace:** Možnost vzít si připravený scénář / oneshot i na místo bez elektřiny či tabletu (plný „papírový offline“ zálohovací režim) nebo si vytisknout vybrané karty/stat blocky ke stolu.
- **Věci k promyšlení při návrhu:**
  - **Co tisknout:** jedna session, celá kampaň/oneshot, nebo samostatný balíček vybraných karet (stat blocky, kouzla, NPC, DM Screen taháky)?
  - **Jak naložit s `@pilulkami` na papíře:**
    - Jen zvýrazněný text v hlavním scénáři + automaticky přidaná **příloha na konci** s kartami, na které session odkazuje (např. 2 sloupce / kompaktní kartičky na vystřižení nebo přehledný list stat blocků)?
    - Možnost zaškrtnout, které typy odkazovaných karet do přílohy přibalit (např. *Postavy & Tvorové* + *Lokace* ano, základní pravidla ne).
  - **Formátování pro tisk (`@media print` vs. generované PDF):**
    - Tiskové CSS (`window.print()` → *Uložit jako PDF* / přímý tisk) bez horní lišty a UI ovládacích prvků, s kontrolou zlomů stránek (`break-inside: avoid` u stat blocků, tabulek a Read-aloud boxů) a volbou úsporného černobílého / světlého rozložení.
  - **Volitelné přepínače:** skrýt/zobrazit *DM poznámky* (např. pro tisk handoutu pro hráče), kompaktní vs. běžná velikost písma.

---

## 2. Fáze 2 — Combat režim *(plánováno)*
- **Koncept:** Samostatný celoobrazovkový režim přepínaný z horního Action Baru (nikoli v malém plovoucím okně).
- **Základní funkce:**
  - Tracker iniciativy a kol (`CombatState` už je připravený v `SessionRuntimeState`).
  - Rychlé přidání tvorů z karet (včetně instancí typu *Goblin 1, Goblin 2…*), správa HP / Temp HP, koncentrace a stavů (Conditions s proklikem na detail pravidla).
  - Rychlý náhled útoků a akcí aktivního tvora přímo v souboji.

---

## 3. D&D 5e (2024) SRD balíček *(po vydání plné databanky)*
- Doplnění konvertoru (`scripts/build-rule-packs.ts`) pro `data/srd-raw/2024/` až bude k dispozici kompletní 2024 SRD / *Rules Glossary*.
- Volitelný import 2024 balíčku v Nastavení (oddělené prefixy ID `srd-2024:...` a filtr podle edice v knihovně i v `Ctrl+K`, aby se obě edice nemíchaly).

---

## 4. Další nápady (Nice-to-have)
- **Import scénáře z Markdownu / Google Docs:** rychlý import existujících poznámek do nové session.
- **Kopie / šablona session nebo kampaně:** zduplikování oneshotu pro jinou herní skupinu s čistým stavem stolu a odškrtnutými checklisty.
- **Rychlý DM scratchpad na session:** volný blok rychlých poznámek během hry (pole `scratchpad` je už připravené v `SessionRuntimeState`).

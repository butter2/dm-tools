# DM Tools

Offline-first PWA pro přípravu (PC) a vedení (tablet) D&D 5e sezení.

## Hlavní funkce
- **Kampaně, oneshoty a sessions:** Stručné scénáře s WYSIWYG editorem (TipTap), bloky *Popis pro hráče* a *DM poznámka*, tabulkami, checklisty a inline `@pilulkami` odkazujícími na karty.
- **Stavebnicový systém karet:** Jednotné karty postav a tvorů (`creature`), schopností (`ability`), předmětů (`item`), kouzel (`spell`), lokací (`location`), pravidel (`rule`) a poznámek (`note`) s automatickým přepočtem D&D 5e mechanik (`To Hit`, `Save DC`, `Damage`, `Finesse`, `PB`).
- **DM stůl (tablet):** 1-tap otevírání plovoucích karet nad scénářem, připínání na stůl, pravý proužek „Na stole“, Screen Wake Lock a tmavý/papírový režim.
- **DM Screen & `Ctrl+K`:** Připínatelné dlaždice oblíbených pravidel a kontextové fulltextové vyhledávání napříč kartami i historií sessions.
- **Plně lokální & přenosné:** Data žijí v IndexedDB prohlížeče (funguje 100% offline), s exportem/importem záloh `.dmtools.json` pro přenos přes Google Disk.

## Vývoj & Build

```bash
npm install
npm run dev        # lokální vývojový server
npm run build      # produkční TypeScript + Vite + PWA build
npm run build:srd  # přegenerování public/rule-packs/srd-2014.json ze surových podkladů
```

---

## Licence & Zdroje pravidel (SRD 5.1 Attribution)

This work includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC and available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License available at https://creativecommons.org/licenses/by/4.0/legalcode.

Strukturovaná JSON data pro předkonvertovaný balíček SRD 5.1 vycházejí z komunitního projektu [5e-bits / 5e-database](https://github.com/5e-bits/5e-database) (MIT License).

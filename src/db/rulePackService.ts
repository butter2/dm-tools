import { db } from './database';
import type { Card, DmScreenPin, RulePack } from '../types/models';

export interface BundledRulePackFile {
  schemaVersion: 1;
  pack: RulePack;
  cards: Card[];
  defaultDmScreenPins: DmScreenPin[];
}

const AUTO_SEED_KEY = 'dm-tools-srd-2014-seeded';

let inflightImport: Promise<{ cardCount: number; pinCount: number }> | null =
  null;

async function fetchSrd2014Bundle(): Promise<BundledRulePackFile> {
  const url = `${import.meta.env.BASE_URL}rule-packs/srd-2014.json`;
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Nepodařilo se načíst SRD balíček (${response.status}).`);
  }
  return (await response.json()) as BundledRulePackFile;
}

/**
 * Idempotentní import / reimport SRD 2014 pod pevnými deterministickými ID.
 * Bezpečně obnoví nebo opraví systémové SRD karty a NIKDY se nedotkne uživatelských
 * kampaní, sessions ani homebrew karet.
 */
export async function importBundledSrd2014(options?: {
  resetDmScreenPins?: boolean;
}): Promise<{ cardCount: number; pinCount: number }> {
  if (inflightImport) return inflightImport;

  inflightImport = (async () => {
    const bundle = await fetchSrd2014Bundle();
    const now = new Date().toISOString();

    const packRecord: RulePack = {
      ...bundle.pack,
      importedAt: now,
    };

    let pinCount = 0;

    await db.transaction(
      'rw',
      [db.cards, db.rulePacks, db.dmScreenPins],
      async () => {
        // bulkPut pod pevnými deterministickými ID -> 100% bezpečný reimport
        await db.cards.bulkPut(bundle.cards);
        await db.rulePacks.put(packRecord);

        const existingPinCount = await db.dmScreenPins.count();
        if (options?.resetDmScreenPins || existingPinCount === 0) {
          if (options?.resetDmScreenPins) {
            await db.dmScreenPins.clear();
          }
          await db.dmScreenPins.bulkPut(bundle.defaultDmScreenPins);
          pinCount = bundle.defaultDmScreenPins.length;
        } else {
          pinCount = existingPinCount;
        }
      },
    );

    try {
      localStorage.setItem(AUTO_SEED_KEY, '1');
    } catch {
      // ignore
    }

    return { cardCount: bundle.cards.length, pinCount };
  })().finally(() => {
    inflightImport = null;
  });

  return inflightImport;
}

export async function resetDefaultDmScreenPins(): Promise<number> {
  const bundle = await fetchSrd2014Bundle();
  await db.transaction('rw', [db.cards, db.dmScreenPins], async () => {
    // Zajistíme, že karty DM Screen quick packu v DB existují
    const dmCards = bundle.cards.filter((c) => c.id.startsWith('dm-screen-2014:'));
    await db.cards.bulkPut(dmCards);
    await db.dmScreenPins.clear();
    await db.dmScreenPins.bulkPut(bundle.defaultDmScreenPins);
  });
  return bundle.defaultDmScreenPins.length;
}

/**
 * Automatický seed při úplně prvním spuštění prázdné aplikace.
 */
export async function seedSrd2014IfFirstRun(): Promise<boolean> {
  const existingPacks = await db.rulePacks.count();
  if (existingPacks > 0) return false;

  try {
    if (localStorage.getItem(AUTO_SEED_KEY) === 'skipped') {
      return false;
    }
  } catch {
    // ignore
  }

  await importBundledSrd2014({ resetDmScreenPins: false });
  return true;
}

/**
 * Nouzový reset lokální databáze (pro případ poškození DB).
 */
export async function hardResetDatabase(): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.campaigns,
      db.sessions,
      db.sessionRuntime,
      db.cards,
      db.rulePacks,
      db.dmScreenPins,
      db.media,
    ],
    async () => {
      await Promise.all([
        db.campaigns.clear(),
        db.sessions.clear(),
        db.sessionRuntime.clear(),
        db.cards.clear(),
        db.rulePacks.clear(),
        db.dmScreenPins.clear(),
        db.media.clear(),
      ]);
    },
  );
  try {
    localStorage.removeItem(AUTO_SEED_KEY);
  } catch {
    // ignore
  }
}

import { db } from './database';
import { useCardsViewStore } from '../store/useCardsViewStore';
import { useSettingsStore } from '../store/useSettingsStore';
import type {
  AppSettings,
  BackupFile,
  Campaign,
  Card,
  DmScreenPin,
  MediaAsset,
  RichTextDoc,
  RulePack,
  Session,
  SessionRuntimeState,
} from '../types/models';

const LAST_BACKUP_KEY = 'dm-tools-last-backup-at';
const AUTO_SEED_KEY = 'dm-tools-srd-2014-seeded';
const APP_VERSION = '0.6.0';

export interface ParsedBackupPreview {
  fileName: string;
  fileSizeBytes: number;
  exportedAt: string;
  schemaVersion: number;
  scope: BackupFile['scope'];
  includesSystemCards: boolean;
  campaignsCount: number;
  campaignNames: string[];
  sessionsCount: number;
  totalCardsCount: number;
  visibleCardsCount: number;
  customCardsCount: number;
  systemCardsCount: number;
  dmScreenPinsCount: number;
  rulePacksCount: number;
  mediaCount: number;
  mediaTotalBytes: number;
  hasSettings: boolean;
  backup: BackupFile;
}

export interface ImportBackupOptions {
  mode: 'merge' | 'replace';
  importDmScreenPins?: boolean;
  importSettings?: boolean;
}

export interface ImportBackupResult {
  campaignsImported: number;
  sessionsImported: number;
  cardsImported: number;
  dmScreenPinsImported: number;
  rulePacksImported: number;
  mediaImported: number;
  settingsImported: boolean;
}

export function getLastBackupAt(): string | null {
  try {
    return localStorage.getItem(LAST_BACKUP_KEY);
  } catch {
    return null;
  }
}

function setLastBackupAt(iso: string): void {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, iso);
  } catch {
    // ignore
  }
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function slugifyFilePart(str: string): string {
  const slug = str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || 'kampan';
}

function getDateStamp(iso: string): string {
  return iso.slice(0, 10);
}

/**
 * Rekurzivně vytáhne všechna cardId z TipTap `cardMention` uzlů v dokumentu.
 */
function collectMentionedCardIds(doc: RichTextDoc | undefined, target: Set<string>): void {
  if (!doc || typeof doc !== 'object') return;
  const node = doc as {
    type?: unknown;
    attrs?: { cardId?: unknown; id?: unknown };
    content?: unknown[];
  };
  if (node.type === 'cardMention') {
    const cid =
      typeof node.attrs?.cardId === 'string'
        ? node.attrs.cardId
        : typeof node.attrs?.id === 'string'
          ? node.attrs.id
          : null;
    if (cid) target.add(cid);
  }
  if (Array.isArray(node.content)) {
    for (const child of node.content) {
      if (child && typeof child === 'object') {
        collectMentionedCardIds(child as RichTextDoc, target);
      }
    }
  }
}

/**
 * Vytáhne všechny navázané karty z objektu karty (creature/location/note linky + @pilulky v popisu).
 */
function collectCardDependencies(card: Card, target: Set<string>): void {
  collectMentionedCardIds(card.body, target);
  if (card.type === 'creature') {
    if (card.data.statBlockMode === 'template' && card.data.statBlockTemplateId) {
      target.add(card.data.statBlockTemplateId);
    }
    for (const id of card.data.itemCardIds ?? []) target.add(id);
    for (const id of card.data.abilityCardIds ?? []) target.add(id);
    for (const id of card.data.spellCardIds ?? []) target.add(id);
    for (const id of card.data.locationCardIds ?? []) target.add(id);
  } else if (card.type === 'location') {
    for (const id of card.data.creatureCardIds ?? []) target.add(id);
    for (const id of card.data.itemCardIds ?? []) target.add(id);
  } else if (card.type === 'note') {
    if (card.data.speakerCardId) target.add(card.data.speakerCardId);
    for (const id of card.data.relatedCardIds ?? []) target.add(id);
  }
}

/**
 * Načte z DB pouze ty media záznamy, na které odkazují exportované karty.
 */
async function collectMediaForCards(cards: Card[]): Promise<MediaAsset[]> {
  const mediaIds = new Set<string>();
  for (const c of cards) {
    if (c.imageId) mediaIds.add(c.imageId);
  }
  if (mediaIds.size === 0) return [];
  const fetched = await db.media.bulkGet(Array.from(mediaIds));
  return fetched.filter((m): m is MediaAsset => Boolean(m));
}

function readCurrentSettings(): AppSettings {
  const s = useSettingsStore.getState();
  return {
    theme: s.theme,
    wakeLockMode: s.wakeLockMode,
    scriptFontSize: s.scriptFontSize,
    defaultRuleset: s.defaultRuleset,
  };
}

/**
 * Vytvoří kompletní zálohu celé aplikace.
 * Ve výchozím nastavení obsahuje i systémové SRD karty (soběstačná záloha).
 */
export async function createFullBackup(options?: {
  includeSystemCards?: boolean;
  includeSettings?: boolean;
}): Promise<BackupFile> {
  const includeSystemCards = options?.includeSystemCards !== false;
  const includeSettings = options?.includeSettings !== false;

  const [campaigns, sessions, sessionRuntime, allCards, dmScreenPins, rulePacks] =
    await Promise.all([
      db.campaigns.toArray(),
      db.sessions.toArray(),
      db.sessionRuntime.toArray(),
      db.cards.toArray(),
      db.dmScreenPins.toArray(),
      db.rulePacks.toArray(),
    ]);

  const cards = includeSystemCards
    ? allCards
    : allCards.filter((c) => !c.isSystem);
  const media = await collectMediaForCards(cards);

  return {
    schemaVersion: 4,
    exportedAt: new Date().toISOString(),
    appVersion: APP_VERSION,
    scope: 'full',
    includesSystemCards: includeSystemCards,
    campaigns,
    sessions,
    sessionRuntime,
    cards,
    dmScreenPins,
    rulePacks: includeSystemCards ? rulePacks : [],
    media,
    settings: includeSettings ? readCurrentSettings() : undefined,
  };
}

/**
 * Vytvoří přenositelnou zálohu jedné konkrétní kampaně/oneshotu.
 * Zahrne její sessions, stav stolu, kampaňové karty a všechny vlastní (non-SRD)
 * globální karty, na které kampaň odkazuje.
 */
export async function createCampaignBackup(
  campaignId: string,
): Promise<{ backup: BackupFile; campaign: Campaign }> {
  const campaign = await db.campaigns.get(campaignId);
  if (!campaign) {
    throw new Error('Kampaň nebyla nalezena.');
  }

  const [sessions, campaignCards] = await Promise.all([
    db.sessions.where('campaignId').equals(campaignId).sortBy('order'),
    db.cards.where('campaignId').equals(campaignId).toArray(),
  ]);

  const sessionIds = sessions.map((s) => s.id);
  const sessionRuntime =
    sessionIds.length > 0
      ? (await db.sessionRuntime.bulkGet(sessionIds)).filter(
          (r): r is SessionRuntimeState => Boolean(r),
        )
      : [];

  // Posbíráme všechny odkazy na karty z textů sessions, traye a kampaňových karet
  const cardMap = new Map<string, Card>();
  for (const c of campaignCards) {
    cardMap.set(c.id, c);
  }

  const referencedIds = new Set<string>();
  for (const s of sessions) {
    collectMentionedCardIds(s.content, referencedIds);
  }
  for (const rt of sessionRuntime) {
    for (const id of rt.activeTrayCardIds) referencedIds.add(id);
  }
  for (const c of campaignCards) {
    collectCardDependencies(c, referencedIds);
  }

  // Rekurzivně přibalíme vlastní (non-system) globální karty, aby přenos oneshotu byl soběstačný
  const checked = new Set<string>(cardMap.keys());
  let frontier = Array.from(referencedIds).filter((id) => !checked.has(id));
  while (frontier.length > 0) {
    for (const id of frontier) checked.add(id);
    const fetched = await db.cards.bulkGet(frontier);
    const nextIds = new Set<string>();
    for (const card of fetched) {
      if (!card || card.isSystem) continue;
      cardMap.set(card.id, card);
      collectCardDependencies(card, nextIds);
    }
    frontier = Array.from(nextIds).filter((id) => !checked.has(id));
  }

  const exportedCards = Array.from(cardMap.values());
  const media = await collectMediaForCards(exportedCards);

  const backup: BackupFile = {
    schemaVersion: 4,
    exportedAt: new Date().toISOString(),
    appVersion: APP_VERSION,
    scope: 'campaign',
    includesSystemCards: false,
    campaigns: [campaign],
    sessions,
    sessionRuntime,
    cards: exportedCards,
    dmScreenPins: [],
    rulePacks: [],
    media,
  };

  return { backup, campaign };
}

/**
 * Spustí stažení `.dmtools.json` souboru v prohlížeči / na tabletu.
 */
export function downloadBackupFile(
  backup: BackupFile,
  labelSlug?: string,
): { filename: string; bytes: number } {
  const dateStamp = getDateStamp(backup.exportedAt);
  const baseName =
    backup.scope === 'campaign'
      ? `dm-tools-${slugifyFilePart(labelSlug ?? backup.campaigns[0]?.name ?? 'kampan')}-${dateStamp}`
      : backup.includesSystemCards === false
        ? `dm-tools-vlastni-data-${dateStamp}`
        : `dm-tools-zaloha-${dateStamp}`;
  const filename = `${baseName}.dmtools.json`;

  // Kompaktní JSON pro velké soubory se SRD (rychlejší a o ~35 % menší na Google Disku)
  const json =
    backup.cards.length > 300
      ? JSON.stringify(backup)
      : JSON.stringify(backup, null, 2);

  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 10_000);

  if (backup.scope === 'full') {
    setLastBackupAt(backup.exportedAt);
  }

  return { filename, bytes: blob.size };
}

function isObjectRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Načte a zvaliduje vybraný `.dmtools.json` soubor a vrátí náhled před importem.
 */
export async function parseAndValidateBackup(
  file: File,
): Promise<ParsedBackupPreview> {
  let rawText: string;
  try {
    rawText = await file.text();
  } catch {
    throw new Error('Soubor se nepodařilo přečíst.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error(
      'Soubor není platný JSON. Vyber prosím platný soubor zálohy `.dmtools.json`.',
    );
  }

  if (!isObjectRecord(parsed)) {
    throw new Error('Neplatná struktura souboru zálohy.');
  }

  const schemaVersion = parsed.schemaVersion;
  if (schemaVersion !== 4) {
    throw new Error(
      `Nepodporovaná verze zálohy (schemaVersion: ${String(schemaVersion)}). Aplikace očekává verzi 4.`,
    );
  }

  const scope = parsed.scope;
  if (scope !== 'full' && scope !== 'campaign' && scope !== 'rule-pack') {
    throw new Error('Soubor zálohy nemá platné pole `scope`.');
  }

  const campaigns = Array.isArray(parsed.campaigns)
    ? (parsed.campaigns as Campaign[])
    : [];
  const sessions = Array.isArray(parsed.sessions)
    ? (parsed.sessions as Session[])
    : [];
  const sessionRuntime = Array.isArray(parsed.sessionRuntime)
    ? (parsed.sessionRuntime as SessionRuntimeState[])
    : [];
  const cards = Array.isArray(parsed.cards) ? (parsed.cards as Card[]) : [];
  const dmScreenPins = Array.isArray(parsed.dmScreenPins)
    ? (parsed.dmScreenPins as DmScreenPin[])
    : [];
  const rulePacks = Array.isArray(parsed.rulePacks)
    ? (parsed.rulePacks as RulePack[])
    : [];
  const media = Array.isArray(parsed.media)
    ? (parsed.media as MediaAsset[])
    : [];

  // Základní integrita položek
  for (const c of campaigns) {
    if (!isObjectRecord(c) || typeof c.id !== 'string' || typeof c.name !== 'string') {
      throw new Error('Záloha obsahuje poškozený záznam kampaně.');
    }
  }
  for (const s of sessions) {
    if (!isObjectRecord(s) || typeof s.id !== 'string' || typeof s.campaignId !== 'string') {
      throw new Error('Záloha obsahuje poškozený záznam session.');
    }
  }
  for (const card of cards) {
    if (
      !isObjectRecord(card) ||
      typeof card.id !== 'string' ||
      typeof card.type !== 'string' ||
      typeof card.title !== 'string'
    ) {
      throw new Error('Záloha obsahuje poškozený záznam karty.');
    }
  }
  for (const m of media) {
    if (
      !isObjectRecord(m) ||
      typeof m.id !== 'string' ||
      typeof m.dataUrl !== 'string' ||
      typeof m.mimeType !== 'string'
    ) {
      throw new Error('Záloha obsahuje poškozený záznam obrázku.');
    }
  }

  const settings = isObjectRecord(parsed.settings)
    ? (parsed.settings as unknown as AppSettings)
    : undefined;

  const exportedAt =
    typeof parsed.exportedAt === 'string'
      ? parsed.exportedAt
      : new Date().toISOString();

  const systemCardsCount = cards.filter((c) => Boolean(c.isSystem)).length;
  const customCardsCount = cards.length - systemCardsCount;
  const visibleCardsCount = cards.filter((c) => !c.hiddenInCatalog).length;

  const mediaTotalBytes = media.reduce(
    (sum, m) => sum + (typeof m.sizeBytes === 'number' ? m.sizeBytes : 0),
    0,
  );

  const backup: BackupFile = {
    schemaVersion: 4,
    exportedAt,
    appVersion: typeof parsed.appVersion === 'string' ? parsed.appVersion : undefined,
    scope,
    includesSystemCards:
      typeof parsed.includesSystemCards === 'boolean'
        ? parsed.includesSystemCards
        : systemCardsCount > 0,
    campaigns,
    sessions,
    sessionRuntime,
    cards,
    dmScreenPins,
    rulePacks,
    media,
    settings,
  };

  return {
    fileName: file.name,
    fileSizeBytes: file.size,
    exportedAt,
    schemaVersion: 4,
    scope,
    includesSystemCards: Boolean(backup.includesSystemCards),
    campaignsCount: campaigns.length,
    campaignNames: campaigns.map((c) => c.name),
    sessionsCount: sessions.length,
    totalCardsCount: cards.length,
    visibleCardsCount,
    customCardsCount,
    systemCardsCount,
    dmScreenPinsCount: dmScreenPins.length,
    rulePacksCount: rulePacks.length,
    mediaCount: media.length,
    mediaTotalBytes,
    hasSettings: Boolean(settings),
    backup,
  };
}

/**
 * Naimportuje ověřený `BackupFile` do IndexedDB v jedné atomické transakci.
 */
export async function importBackup(
  backup: BackupFile,
  options: ImportBackupOptions,
): Promise<ImportBackupResult> {
  const mode = backup.scope === 'campaign' ? 'merge' : options.mode;
  const shouldImportPins =
    mode === 'replace'
      ? true
      : Boolean(options.importDmScreenPins && backup.dmScreenPins.length > 0);
  const shouldImportSettings = Boolean(options.importSettings && backup.settings);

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
      if (mode === 'replace') {
        await Promise.all([
          db.campaigns.clear(),
          db.sessions.clear(),
          db.sessionRuntime.clear(),
          db.cards.clear(),
          db.rulePacks.clear(),
          db.dmScreenPins.clear(),
          db.media.clear(),
        ]);
      }

      if (backup.campaigns.length > 0) {
        await db.campaigns.bulkPut(backup.campaigns);
      }
      if (backup.sessions.length > 0) {
        await db.sessions.bulkPut(backup.sessions);
      }
      if (backup.sessionRuntime.length > 0) {
        await db.sessionRuntime.bulkPut(backup.sessionRuntime);
      }
      if (backup.cards.length > 0) {
        await db.cards.bulkPut(backup.cards);
      }
      if (backup.rulePacks && backup.rulePacks.length > 0) {
        await db.rulePacks.bulkPut(backup.rulePacks);
      }
      if (backup.media && backup.media.length > 0) {
        await db.media.bulkPut(backup.media);
      }
      if (shouldImportPins && backup.dmScreenPins.length > 0) {
        if (mode === 'replace') {
          await db.dmScreenPins.bulkPut(backup.dmScreenPins);
        } else {
          // Při sloučení s přebíráním DM Screenu aktualizujeme/přidáme dlaždice podle ID
          await db.dmScreenPins.bulkPut(backup.dmScreenPins);
        }
      }
    },
  );

  // Vyčistit in-memory cache seznamu karet, aby se okamžitě propsaly nové/smazané karty
  useCardsViewStore.getState().clearCache();

  if (shouldImportSettings && backup.settings) {
    useSettingsStore.getState().updateSettings(backup.settings);
  }

  // Pokud záloha obsahovala SRD balíček nebo systémové karty, označíme DB jako naplněnou
  if (
    (backup.rulePacks && backup.rulePacks.length > 0) ||
    backup.cards.some((c) => c.isSystem)
  ) {
    try {
      localStorage.setItem(AUTO_SEED_KEY, '1');
    } catch {
      // ignore
    }
  }

  return {
    campaignsImported: backup.campaigns.length,
    sessionsImported: backup.sessions.length,
    cardsImported: backup.cards.length,
    dmScreenPinsImported: shouldImportPins ? backup.dmScreenPins.length : 0,
    rulePacksImported: backup.rulePacks?.length ?? 0,
    mediaImported: backup.media?.length ?? 0,
    settingsImported: shouldImportSettings,
  };
}

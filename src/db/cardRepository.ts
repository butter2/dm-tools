import { db } from './database';
import { buildCardPlainText } from '../components/cards/cardMeta';
import type { Card } from '../types/models';

export type NewCardInput = Omit<
  Card,
  'id' | 'plainText' | 'createdAt' | 'updatedAt'
>;

export async function createCard(input: NewCardInput): Promise<Card> {
  const now = new Date().toISOString();
  const card = {
    ...input,
    id: crypto.randomUUID(),
    title: input.title.trim(),
    aliases: input.aliases.map((a) => a.trim()).filter(Boolean),
    tags: input.tags.map((t) => t.trim()).filter(Boolean),
    summary: input.summary?.trim() || undefined,
    plainText: '',
    createdAt: now,
    updatedAt: now,
  } as Card;

  card.plainText = buildCardPlainText(card);

  await db.transaction('rw', [db.cards, db.campaigns], async () => {
    await db.cards.add(card);
    if (card.campaignId) {
      await db.campaigns.update(card.campaignId, { updatedAt: now });
    }
  });

  return card;
}

export async function updateCard(
  id: string,
  changes: Omit<Card, 'id' | 'plainText' | 'createdAt' | 'updatedAt'>,
): Promise<Card | null> {
  const existing = await db.cards.get(id);
  if (!existing) return null;

  const now = new Date().toISOString();
  const next = {
    ...existing,
    ...changes,
    id: existing.id,
    title: changes.title.trim(),
    aliases: changes.aliases.map((a) => a.trim()).filter(Boolean),
    tags: changes.tags.map((t) => t.trim()).filter(Boolean),
    summary: changes.summary?.trim() || undefined,
    createdAt: existing.createdAt,
    updatedAt: now,
    plainText: '',
  } as Card;

  next.plainText = buildCardPlainText(next);

  await db.transaction('rw', [db.cards, db.campaigns], async () => {
    await db.cards.put(next);
    if (next.campaignId) {
      await db.campaigns.update(next.campaignId, { updatedAt: now });
    }
  });

  return next;
}

export async function deleteCard(id: string): Promise<void> {
  const existing = await db.cards.get(id);
  if (!existing) return;

  await db.transaction('rw', [db.cards, db.dmScreenPins, db.campaigns], async () => {
    await db.cards.delete(id);
    await db.dmScreenPins.where('cardId').equals(id).delete();
    if (existing.campaignId) {
      await db.campaigns.update(existing.campaignId, {
        updatedAt: new Date().toISOString(),
      });
    }
  });
}

export async function cloneCard(
  sourceCard: Card,
  options: {
    scope: 'global' | 'campaign';
    campaignId: string | null;
    title?: string;
  },
): Promise<Card> {
  const now = new Date().toISOString();
  const cloned = {
    ...structuredClone(sourceCard),
    id: crypto.randomUUID(),
    title: options.title?.trim() || `${sourceCard.title} (kopie)`,
    scope: options.scope,
    campaignId: options.scope === 'campaign' ? options.campaignId : null,
    rulePackId: options.scope === 'global' ? 'homebrew' : null,
    sourceCardId: sourceCard.id,
    isSystem: false,
    createdAt: now,
    updatedAt: now,
  } as Card;

  cloned.plainText = buildCardPlainText(cloned);
  await db.cards.add(cloned);
  return cloned;
}

export async function toggleDmScreenPin(cardId: string): Promise<boolean> {
  const existing = await db.dmScreenPins.where('cardId').equals(cardId).first();
  if (existing) {
    await db.dmScreenPins.delete(existing.id);
    return false;
  }

  const allPins = await db.dmScreenPins.toArray();
  const maxOrder = allPins.reduce((max, p) => Math.max(max, p.order), 0);
  await db.dmScreenPins.add({
    id: crypto.randomUUID(),
    cardId,
    order: maxOrder + 1,
    size: 'compact',
  });
  return true;
}

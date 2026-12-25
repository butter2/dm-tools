import { db } from './database';
import { cleanupUnusedMedia } from './mediaService';
import type { Campaign, RichTextDoc, Ruleset, Session } from '../types/models';

export function createEmptyDoc(initialText = ''): RichTextDoc {
  if (!initialText.trim()) {
    return {
      type: 'doc',
      content: [{ type: 'paragraph' }],
    };
  }
  const paragraphs = initialText.split(/\r?\n/).map((line) => ({
    type: 'paragraph',
    content: line ? [{ type: 'text', text: line }] : undefined,
  }));
  return {
    type: 'doc',
    content: paragraphs,
  };
}

export async function createCampaign(input: {
  name: string;
  kind: 'campaign' | 'oneshot';
  ruleset: Ruleset;
  description?: string;
}): Promise<Campaign> {
  const now = new Date().toISOString();
  const campaign: Campaign = {
    id: crypto.randomUUID(),
    name: input.name.trim(),
    kind: input.kind,
    ruleset: input.ruleset,
    description: input.description?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction('rw', [db.campaigns, db.sessions, db.sessionRuntime], async () => {
    await db.campaigns.add(campaign);

    // Pro oneshot rovnou vytvoříme výchozí 1. session, aby mohl DM hned psát
    if (campaign.kind === 'oneshot') {
      const sessionId = crypto.randomUUID();
      await db.sessions.add({
        id: sessionId,
        campaignId: campaign.id,
        title: campaign.name,
        order: 1,
        content: createEmptyDoc(),
        plainText: '',
        summary: 'Hlavní scénář oneshotu',
        createdAt: now,
        updatedAt: now,
      });
      await db.sessionRuntime.add({
        sessionId,
        activeTrayCardIds: [],
        scratchpad: '',
        combat: null,
        updatedAt: now,
      });
    }
  });

  return campaign;
}

export async function updateCampaign(
  id: string,
  changes: Partial<Pick<Campaign, 'name' | 'kind' | 'ruleset' | 'description'>>,
): Promise<void> {
  await db.campaigns.update(id, {
    ...changes,
    name: changes.name !== undefined ? changes.name.trim() : undefined,
    description:
      changes.description !== undefined
        ? changes.description.trim() || undefined
        : undefined,
    updatedAt: new Date().toISOString(),
  });
}

export async function deleteCampaign(id: string): Promise<void> {
  const removedMediaIds: string[] = [];

  await db.transaction(
    'rw',
    [db.campaigns, db.sessions, db.sessionRuntime, db.cards],
    async () => {
      const [campaignSessions, campaignCards] = await Promise.all([
        db.sessions.where('campaignId').equals(id).toArray(),
        db.cards.where('campaignId').equals(id).toArray(),
      ]);
      const sessionIds = campaignSessions.map((s) => s.id);

      for (const c of campaignCards) {
        if (c.imageId) removedMediaIds.push(c.imageId);
      }

      if (sessionIds.length > 0) {
        await db.sessionRuntime.bulkDelete(sessionIds);
        await db.sessions.bulkDelete(sessionIds);
      }

      await db.cards.where('campaignId').equals(id).delete();
      await db.campaigns.delete(id);
    },
  );

  if (removedMediaIds.length > 0) {
    await cleanupUnusedMedia(removedMediaIds);
  }
}

export async function createSession(input: {
  campaignId: string;
  title: string;
  summary?: string;
}): Promise<Session> {
  const now = new Date().toISOString();
  const existing = await db.sessions
    .where('campaignId')
    .equals(input.campaignId)
    .toArray();
  const maxOrder = existing.reduce((max, s) => Math.max(max, s.order), 0);

  const session: Session = {
    id: crypto.randomUUID(),
    campaignId: input.campaignId,
    title: input.title.trim(),
    order: maxOrder + 1,
    content: createEmptyDoc(),
    plainText: '',
    summary: input.summary?.trim() || undefined,
    createdAt: now,
    updatedAt: now,
  };

  await db.transaction('rw', [db.sessions, db.sessionRuntime, db.campaigns], async () => {
    await db.sessions.add(session);
    await db.sessionRuntime.add({
      sessionId: session.id,
      activeTrayCardIds: [],
      scratchpad: '',
      combat: null,
      updatedAt: now,
    });
    await db.campaigns.update(input.campaignId, { updatedAt: now });
  });

  return session;
}

export async function updateSession(
  id: string,
  changes: Partial<Pick<Session, 'title' | 'summary' | 'content' | 'plainText'>>,
): Promise<void> {
  const now = new Date().toISOString();
  const existing = await db.sessions.get(id);
  if (!existing) return;

  await db.transaction('rw', [db.sessions, db.campaigns], async () => {
    await db.sessions.update(id, {
      ...changes,
      title: changes.title !== undefined ? changes.title.trim() : undefined,
      summary:
        changes.summary !== undefined ? changes.summary.trim() || undefined : undefined,
      updatedAt: now,
    });
    await db.campaigns.update(existing.campaignId, { updatedAt: now });
  });
}

export async function deleteSession(id: string): Promise<void> {
  const existing = await db.sessions.get(id);
  if (!existing) return;

  await db.transaction('rw', [db.sessions, db.sessionRuntime, db.campaigns], async () => {
    await db.sessionRuntime.delete(id);
    await db.sessions.delete(id);

    // Přečíslování zbývajících sessions v kampani
    const remaining = await db.sessions
      .where('campaignId')
      .equals(existing.campaignId)
      .sortBy('order');

    for (let i = 0; i < remaining.length; i++) {
      if (remaining[i].order !== i + 1) {
        await db.sessions.update(remaining[i].id, { order: i + 1 });
      }
    }

    await db.campaigns.update(existing.campaignId, {
      updatedAt: new Date().toISOString(),
    });
  });
}

export async function moveSessionOrder(
  campaignId: string,
  sessionId: string,
  direction: 'up' | 'down',
): Promise<void> {
  const sessions = await db.sessions
    .where('campaignId')
    .equals(campaignId)
    .sortBy('order');

  const idx = sessions.findIndex((s) => s.id === sessionId);
  if (idx === -1) return;

  const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
  if (targetIdx < 0 || targetIdx >= sessions.length) return;

  const a = sessions[idx];
  const b = sessions[targetIdx];

  await db.transaction('rw', [db.sessions], async () => {
    await db.sessions.update(a.id, { order: b.order });
    await db.sessions.update(b.id, { order: a.order });
  });
}

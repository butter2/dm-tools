import { db } from './database';
import type { SessionRuntimeState } from '../types/models';

export async function ensureSessionRuntime(
  sessionId: string,
): Promise<SessionRuntimeState> {
  const existing = await db.sessionRuntime.get(sessionId);
  if (existing) return existing;

  const created: SessionRuntimeState = {
    sessionId,
    activeTrayCardIds: [],
    scratchpad: '',
    combat: null,
    updatedAt: new Date().toISOString(),
  };
  await db.sessionRuntime.put(created);
  return created;
}

export async function addCardToTray(
  sessionId: string,
  cardId: string,
): Promise<void> {
  const runtime = await ensureSessionRuntime(sessionId);
  if (runtime.activeTrayCardIds.includes(cardId)) return;

  await db.sessionRuntime.update(sessionId, {
    activeTrayCardIds: [...runtime.activeTrayCardIds, cardId],
    updatedAt: new Date().toISOString(),
  });
}

export async function removeCardFromTray(
  sessionId: string,
  cardId: string,
): Promise<void> {
  const runtime = await db.sessionRuntime.get(sessionId);
  if (!runtime) return;

  await db.sessionRuntime.update(sessionId, {
    activeTrayCardIds: runtime.activeTrayCardIds.filter((id) => id !== cardId),
    updatedAt: new Date().toISOString(),
  });
}

export async function clearSessionTray(sessionId: string): Promise<void> {
  const runtime = await db.sessionRuntime.get(sessionId);
  if (!runtime) return;

  await db.sessionRuntime.update(sessionId, {
    activeTrayCardIds: [],
    updatedAt: new Date().toISOString(),
  });
}

export async function updateSessionScratchpad(
  sessionId: string,
  scratchpad: string,
): Promise<void> {
  await ensureSessionRuntime(sessionId);
  await db.sessionRuntime.update(sessionId, {
    scratchpad,
    updatedAt: new Date().toISOString(),
  });
}

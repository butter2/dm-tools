import Dexie, { type EntityTable } from 'dexie';
import type {
  Campaign,
  Card,
  CreatureData,
  DmScreenPin,
  RulePack,
  Session,
  SessionRuntimeState,
  StatBlockData,
} from '../types/models';

export class DmToolsDatabase extends Dexie {
  campaigns!: EntityTable<Campaign, 'id'>;
  sessions!: EntityTable<Session, 'id'>;
  sessionRuntime!: EntityTable<SessionRuntimeState, 'sessionId'>;
  cards!: EntityTable<Card, 'id'>;
  rulePacks!: EntityTable<RulePack, 'id'>;
  dmScreenPins!: EntityTable<DmScreenPin, 'id'>;

  constructor() {
    super('dm-tools-db');
    this.version(1).stores({
      campaigns: 'id, kind, ruleset, updatedAt',
      sessions: 'id, campaignId, order, updatedAt',
      sessionRuntime: 'sessionId, updatedAt',
      cards:
        'id, type, scope, campaignId, ruleset, rulePackId, title, *tags, *aliases, updatedAt',
      rulePacks: 'id, ruleset',
      dmScreenPins: 'id, cardId, order',
    });

    // Migrace z v1 (oddělené monster + npc) na v2 (sjednocené creature)
    this.version(2)
      .stores({
        campaigns: 'id, kind, ruleset, updatedAt',
        sessions: 'id, campaignId, order, updatedAt',
        sessionRuntime: 'sessionId, updatedAt',
        cards:
          'id, type, scope, campaignId, ruleset, rulePackId, title, *tags, *aliases, updatedAt',
        rulePacks: 'id, ruleset',
        dmScreenPins: 'id, cardId, order',
      })
      .upgrade(async (tx) => {
        const cardsTable = tx.table('cards');
        await cardsTable.toCollection().modify((record: Record<string, unknown>) => {
          if (record.type === 'monster') {
            const oldData = record.data as StatBlockData;
            const nextData: CreatureData = {
              statBlockMode: 'inline',
              statBlock: oldData,
            };
            record.type = 'creature';
            record.data = nextData;
          } else if (record.type === 'npc') {
            const oldNpc = record.data as Record<string, string | undefined>;
            const nextData: CreatureData = {
              roleplay: {
                role: oldNpc.role,
                race: oldNpc.race,
                appearance: oldNpc.appearance,
                motivation: oldNpc.motivation,
                secret: oldNpc.secret,
              },
              statBlockMode: oldNpc.statBlockCardId ? 'template' : 'none',
              statBlockTemplateId: oldNpc.statBlockCardId,
            };
            record.type = 'creature';
            record.data = nextData;
          }
        });
      });
  }
}

export const db = new DmToolsDatabase();

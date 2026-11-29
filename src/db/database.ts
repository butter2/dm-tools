import Dexie, { type EntityTable } from 'dexie';
import type {
  Campaign,
  Card,
  DmScreenPin,
  RulePack,
  Session,
  SessionRuntimeState,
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
  }
}

export const db = new DmToolsDatabase();

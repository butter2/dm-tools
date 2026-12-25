import Dexie, { type EntityTable } from 'dexie';
import type {
  Campaign,
  Card,
  DmScreenPin,
  MediaAsset,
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
  media!: EntityTable<MediaAsset, 'id'>;

  constructor() {
    super('dm-tools');
    this.version(1).stores({
      campaigns: 'id, kind, ruleset, updatedAt',
      sessions: 'id, campaignId, order, updatedAt',
      sessionRuntime: 'sessionId, updatedAt',
      cards:
        'id, type, scope, campaignId, ruleset, rulePackId, title, *tags, *aliases, updatedAt',
      rulePacks: 'id, ruleset',
      dmScreenPins: 'id, cardId, order',
    });

    this.version(2).stores({
      campaigns: 'id, kind, ruleset, updatedAt',
      sessions: 'id, campaignId, order, updatedAt',
      sessionRuntime: 'sessionId, updatedAt',
      cards:
        'id, type, scope, campaignId, ruleset, rulePackId, title, *tags, *aliases, updatedAt',
      rulePacks: 'id, ruleset',
      dmScreenPins: 'id, cardId, order',
      media: 'id, createdAt',
    });
  }
}

export const db = new DmToolsDatabase();

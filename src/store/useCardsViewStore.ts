import { create } from 'zustand';
import type { Card, CardType, Ruleset } from '../types/models';

export const DEFAULT_PAGE_SIZE = 60;

export interface CardListFilterState {
  selectedType: CardType | 'all';
  creatureSubFilter: 'all' | 'roleplay' | 'statblock';
  selectedRuleset: Ruleset | 'all';
  showHiddenSubcards: boolean;
  query: string;
  visibleCount: number;
  scrollY: number;
}

export function createDefaultFilterState(): CardListFilterState {
  return {
    selectedType: 'all',
    creatureSubFilter: 'all',
    selectedRuleset: 'all',
    showHiddenSubcards: false,
    query: '',
    visibleCount: DEFAULT_PAGE_SIZE,
    scrollY: 0,
  };
}

interface CardsViewStore {
  /** Stav přepínače na globální stránce /cards */
  globalScopeFilter: 'global' | 'all';
  /** Poslední aktivní záložka pro každou kampaň (sessions / cards) */
  campaignTabs: Record<string, 'sessions' | 'cards'>;
  /** Uložené filtry, visibleCount a scrollY podle klíče pohledu ('global' nebo 'campaign:<id>') */
  views: Record<string, CardListFilterState>;
  /** Lehká in-memory cache posledních načtených karet podle klíče pohledu (pro nulové bliknutí při kroku Zpět) */
  cachedCards: Record<string, Card[]>;

  setGlobalScopeFilter: (scope: 'global' | 'all') => void;
  setCampaignTab: (campaignId: string, tab: 'sessions' | 'cards') => void;
  updateView: (viewKey: string, patch: Partial<CardListFilterState>) => void;
  setCachedCards: (viewKey: string, cards: Card[]) => void;
  clearCache: () => void;
}

export const useCardsViewStore = create<CardsViewStore>((set) => ({
  globalScopeFilter: 'global',
  campaignTabs: {},
  views: {},
  cachedCards: {},

  setGlobalScopeFilter: (globalScopeFilter) =>
    set((state) => {
      const current = state.views.global ?? createDefaultFilterState();
      return {
        globalScopeFilter,
        views: {
          ...state.views,
          global: {
            ...current,
            visibleCount: DEFAULT_PAGE_SIZE,
            scrollY: 0,
          },
        },
      };
    }),

  setCampaignTab: (campaignId, tab) =>
    set((state) => ({
      campaignTabs: { ...state.campaignTabs, [campaignId]: tab },
    })),

  updateView: (viewKey, patch) =>
    set((state) => {
      const current = state.views[viewKey] ?? createDefaultFilterState();
      return {
        views: {
          ...state.views,
          [viewKey]: { ...current, ...patch },
        },
      };
    }),

  setCachedCards: (viewKey, cards) =>
    set((state) => ({
      cachedCards: { ...state.cachedCards, [viewKey]: cards },
    })),

  clearCache: () => set({ cachedCards: {} }),
}));

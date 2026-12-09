import { useEffect } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus } from 'lucide-react';
import { db } from '../db/database';
import { useCardsViewStore } from '../store/useCardsViewStore';
import type { ReturnOrigin } from '../utils/navigation';
import { CardListView } from '../components/cards/CardListView';

const CARDS_ORIGIN: ReturnOrigin = {
  pathname: '/cards',
  label: 'Zpět na seznam karet',
  canGoBack: true,
};

export function CardsPage() {
  const scopeFilter = useCardsViewStore((s) => s.globalScopeFilter);
  const setScopeFilter = useCardsViewStore((s) => s.setGlobalScopeFilter);
  const cacheKey = `global:${scopeFilter}`;
  const cached = useCardsViewStore((s) => s.cachedCards[cacheKey]);
  const setCachedCards = useCardsViewStore((s) => s.setCachedCards);

  const liveCards = useLiveQuery(async () => {
    if (scopeFilter === 'global') {
      return db.cards.where('scope').equals('global').toArray();
    }
    return db.cards.toArray();
  }, [scopeFilter]);

  useEffect(() => {
    if (liveCards !== undefined) {
      setCachedCards(cacheKey, liveCards);
    }
  }, [liveCards, cacheKey, setCachedCards]);

  // Okamžitě použijeme cache při návratu zpět (nulové bliknutí a okamžitá obnova scrollu)
  const cards = liveCards ?? cached;

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Karty &amp; Pravidla
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Globální knihovna pravidel, spellů, monster, itemů a vlastního homebrew.
          </p>
        </div>

        <Link
          to="/cards/new?scope=global"
          state={{ from: CARDS_ORIGIN }}
          className="flex h-11 items-center gap-2 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700"
        >
          <Plus className="h-4 w-4" />
          <span>Nová karta</span>
        </Link>
      </div>

      {/* Přepínač rozsahu (drží si stav v useCardsViewStore i po návratu zpět) */}
      <div className="mt-5 flex gap-1 border-b border-stone-200 dark:border-stone-800">
        <button
          type="button"
          onClick={() => setScopeFilter('global')}
          className={`border-b-2 px-4 py-2 text-sm font-semibold transition ${
            scopeFilter === 'global'
              ? 'border-amber-600 text-amber-700 dark:border-amber-500 dark:text-amber-400'
              : 'border-transparent text-stone-500 hover:text-stone-800 dark:text-stone-400'
          }`}
        >
          Globální kompendium &amp; Pravidla
        </button>
        <button
          type="button"
          onClick={() => setScopeFilter('all')}
          className={`border-b-2 px-4 py-2 text-sm font-semibold transition ${
            scopeFilter === 'all'
              ? 'border-amber-600 text-amber-700 dark:border-amber-500 dark:text-amber-400'
              : 'border-transparent text-stone-500 hover:text-stone-800 dark:text-stone-400'
          }`}
        >
          Všechny karty (včetně kampaňových)
        </button>
      </div>

      <div className="mt-5">
        {cards === undefined ? (
          <div className="py-12 text-center text-sm text-stone-500">
            Načítám karty…
          </div>
        ) : (
          <CardListView
            viewKey="global"
            cards={cards}
            backOrigin={CARDS_ORIGIN}
            newCardUrl="/cards/new?scope=global"
            showRulesetFilter
            emptyTitle="Zatím tu nemáš žádné globální karty"
            emptyDescription="Můžeš si založit vlastní kartu nebo v Nastavení načíst SRD 5e 2014 balíček."
          />
        )}
      </div>
    </div>
  );
}

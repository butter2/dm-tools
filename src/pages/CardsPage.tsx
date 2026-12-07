import { useState } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus } from 'lucide-react';
import { db } from '../db/database';
import { CardListView } from '../components/cards/CardListView';

export function CardsPage() {
  const [scopeFilter, setScopeFilter] = useState<'global' | 'all'>('global');

  const cards = useLiveQuery(async () => {
    if (scopeFilter === 'global') {
      return db.cards.where('scope').equals('global').toArray();
    }
    return db.cards.toArray();
  }, [scopeFilter]);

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
          className="flex h-11 items-center gap-2 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700"
        >
          <Plus className="h-4 w-4" />
          <span>Nová karta</span>
        </Link>
      </div>

      {/* Přepínač rozsahu (Globální vs. Vše vč. kampaňových) */}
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
            cards={cards}
            newCardUrl="/cards/new?scope=global"
            showRulesetFilter
            emptyTitle="Zatím tu nemáš žádné globální karty"
            emptyDescription="Můžeš si rovnou založit vlastní pravidlo, spell, monstrum nebo item. Import kompletního SRD 5e 2014 balíčku přidáme v Milníku 5."
          />
        )}
      </div>
    </div>
  );
}

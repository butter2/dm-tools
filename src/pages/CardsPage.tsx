import { useEffect, useMemo } from 'react';
import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, ScrollText } from 'lucide-react';
import { db } from '../db/database';
import { useCardsViewStore } from '../store/useCardsViewStore';
import type { ReturnOrigin } from '../utils/navigation';
import {
  CardListView,
  FilterToggleSwitch,
} from '../components/cards/CardListView';

const CARDS_ORIGIN: ReturnOrigin = {
  pathname: '/cards',
  label: 'Zpět na seznam karet',
  canGoBack: true,
};

export function CardsPage() {
  const includeGlobal = useCardsViewStore((s) => s.includeGlobal);
  const campaignFilter = useCardsViewStore((s) => s.campaignFilter);
  const setIncludeGlobal = useCardsViewStore((s) => s.setIncludeGlobal);
  const setCampaignFilter = useCardsViewStore((s) => s.setCampaignFilter);

  const campaigns = useLiveQuery(
    () => db.campaigns.orderBy('updatedAt').reverse().toArray(),
    [],
  );

  // Pokud vybraná kampaň už neexistuje (byla smazána), bezpečně přepneme na 'none'
  useEffect(() => {
    if (
      campaigns &&
      campaignFilter !== 'none' &&
      campaignFilter !== 'all' &&
      !campaigns.some((c) => c.id === campaignFilter)
    ) {
      setCampaignFilter('none');
    }
  }, [campaigns, campaignFilter, setCampaignFilter]);

  const campaignNameMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of campaigns ?? []) {
      map.set(c.id, c.name);
    }
    return map;
  }, [campaigns]);

  const cacheKey = `global:${includeGlobal ? '1' : '0'}:${campaignFilter}`;
  const cached = useCardsViewStore((s) => s.cachedCards[cacheKey]);
  const setCachedCards = useCardsViewStore((s) => s.setCachedCards);

  const liveCards = useLiveQuery(async () => {
    // 1. Jen globální
    if (includeGlobal && campaignFilter === 'none') {
      return db.cards.where('scope').equals('global').toArray();
    }
    // 2. Globální + všechny kampaně
    if (includeGlobal && campaignFilter === 'all') {
      return db.cards.toArray();
    }
    // 3. Jen kampaňové karty ze všech kampaní
    if (!includeGlobal && campaignFilter === 'all') {
      return db.cards.where('scope').equals('campaign').toArray();
    }
    // 4. Konkrétní kampaň (+ volitelně globální)
    if (campaignFilter !== 'none') {
      const campaignCards = await db.cards
        .where('campaignId')
        .equals(campaignFilter)
        .toArray();
      if (!includeGlobal) return campaignCards;
      const globalCards = await db.cards.where('scope').equals('global').toArray();
      return [...campaignCards, ...globalCards];
    }
    return [];
  }, [includeGlobal, campaignFilter]);

  useEffect(() => {
    if (liveCards !== undefined) {
      setCachedCards(cacheKey, liveCards);
    }
  }, [liveCards, cacheKey, setCachedCards]);

  // Okamžitě použijeme cache při návratu zpět (nulové bliknutí a okamžitá obnova scrollu)
  const cards = liveCards ?? cached;

  // Pokud filtruješ konkrétní kampaň, tlačítko "+ Nová karta" ji rovnou předvyplní
  const isSpecificCampaign =
    campaignFilter !== 'none' && campaignFilter !== 'all';
  const newCardUrl = isSpecificCampaign
    ? `/cards/new?scope=campaign&campaignId=${campaignFilter}`
    : '/cards/new?scope=global';

  const scopeControls = (
    <div className="flex flex-wrap items-center gap-2">
      {/* Combobox výběru kampaně */}
      <div className="relative flex items-center">
        <ScrollText className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-amber-600 dark:text-amber-500" />
        <select
          aria-label="Filtrovat podle kampaně"
          value={campaignFilter}
          onChange={(e) => setCampaignFilter(e.target.value)}
          className={`h-9 max-w-[230px] cursor-pointer appearance-none rounded-xl border bg-white py-1 pl-8 pr-7 text-xs font-semibold outline-none transition focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:bg-stone-900 ${
            campaignFilter !== 'none'
              ? 'border-amber-400/80 text-amber-900 dark:border-amber-600/70 dark:text-amber-200'
              : 'border-stone-200 text-stone-700 dark:border-stone-700 dark:text-stone-300'
          }`}
          style={{
            backgroundImage:
              "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%2378716c' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")",
            backgroundRepeat: 'no-repeat',
            backgroundPosition: 'right 0.6rem center',
          }}
        >
          <option value="none">Bez kampaňových karet</option>
          <option value="all">Všechny kampaně</option>
          {campaigns && campaigns.length > 0 && (
            <optgroup label="Konkrétní kampaň">
              {campaigns.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </optgroup>
          )}
        </select>
      </div>

      {/* Toggle globálních karet */}
      <FilterToggleSwitch
        checked={includeGlobal}
        onChange={setIncludeGlobal}
        label="Globální"
        title="Zahrnout globální kompendium (SRD pravidla, spelly, monstra, itemy a vlastní globální homebrew)"
      />
    </div>
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Karty &amp; Pravidla
          </h1>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Kompendium pravidel, spellů, monster, itemů i karet tvých kampaní.
          </p>
        </div>

        <Link
          to={newCardUrl}
          state={{ from: CARDS_ORIGIN }}
          className="flex h-11 items-center gap-2 rounded-xl bg-amber-600 px-4 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700"
        >
          <Plus className="h-4 w-4" />
          <span>Nová karta</span>
        </Link>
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
            scopeControls={scopeControls}
            campaignNameMap={campaignNameMap}
            newCardUrl={newCardUrl}
            showRulesetFilter
            emptyTitle={
              isSpecificCampaign
                ? `V kampani „${campaignNameMap.get(campaignFilter) ?? ''}“ zatím nejsou žádné karty`
                : 'Žádné karty pro zvolený filtr'
            }
            emptyDescription={
              isSpecificCampaign
                ? 'Založ první kartu pro tuto kampaň nebo zapni přepínač Globální.'
                : 'Můžeš si založit vlastní kartu nebo zapnout globální kompendium.'
            }
          />
        )}
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  ArrowLeft,
  Copy,
  Pencil,
  Shield,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { db } from '../db/database';
import {
  cloneCard,
  deleteCard,
  toggleDmScreenPin,
} from '../db/cardRepository';
import {
  canUseHistoryBack,
  getRouteNavState,
  goBackOrFallback,
  type RouteNavState,
} from '../utils/navigation';
import { CARD_TYPE_META } from '../components/cards/cardMeta';
import { CardRenderer } from '../components/cards/CardRenderer';

export function CardDetailPage() {
  const { cardId } = useParams<{ cardId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const [cloneMenuOpen, setCloneMenuOpen] = useState(false);
  const navState = getRouteNavState(location.state);

  const data = useLiveQuery(async () => {
    if (!cardId) return null;
    const [card, pin, campaigns] = await Promise.all([
      db.cards.get(cardId),
      db.dmScreenPins.where('cardId').equals(cardId).first(),
      db.campaigns.orderBy('updatedAt').reverse().toArray(),
    ]);
    const ownerCampaign =
      card?.campaignId ? await db.campaigns.get(card.campaignId) : undefined;
    return { card, isPinned: Boolean(pin), campaigns, ownerCampaign };
  }, [cardId]);

  if (data === undefined) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-stone-500">
        Načítám kartu…
      </div>
    );
  }

  if (!data || !data.card) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <p className="text-stone-600 dark:text-stone-400">
          Karta nebyla nalezena.
        </p>
        <Link
          to="/cards"
          className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-amber-600 hover:underline"
        >
          <ArrowLeft className="h-4 w-4" />
          Zpět na seznam karet
        </Link>
      </div>
    );
  }

  const { card, isPinned, campaigns, ownerCampaign } = data;
  const meta = CARD_TYPE_META[card.type];
  const fallbackBackUrl = ownerCampaign
    ? `/campaigns/${ownerCampaign.id}`
    : '/cards';
  const backLabel =
    navState.from?.label ??
    (ownerCampaign
      ? `Zpět do kampaně ${ownerCampaign.name}`
      : 'Zpět na seznam karet');

  const editNavState: RouteNavState = {
    from: {
      pathname: `/cards/${card.id}`,
      label: `Zpět na ${card.title}`,
      canGoBack: true,
    },
    returnAfterSave: navState.from,
  };

  const handleBack = () => {
    goBackOrFallback(navigate, navState.from, fallbackBackUrl);
  };

  const handleDelete = async () => {
    const ok = window.confirm(`Opravdu smazat kartu „${card.title}“?`);
    if (!ok) return;
    await deleteCard(card.id);
    if (navState.from?.canGoBack && canUseHistoryBack()) {
      navigate(-1);
    } else {
      navigate(navState.from?.pathname ?? fallbackBackUrl, { replace: true });
    }
  };

  const handleClone = async (scope: 'global' | 'campaign', campaignId: string | null) => {
    const cloned = await cloneCard(card, { scope, campaignId });
    setCloneMenuOpen(false);
    navigate(`/cards/${cloned.id}/edit`, { state: editNavState });
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Horní lišta akcí */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-amber-700 dark:text-stone-400 dark:hover:text-amber-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{backLabel}</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void toggleDmScreenPin(card.id)}
            className={`flex h-10 items-center gap-1.5 rounded-xl border px-3 text-sm font-medium transition ${
              isPinned
                ? 'border-amber-500 bg-amber-50 text-amber-900 dark:border-amber-500 dark:bg-amber-900/30 dark:text-amber-200'
                : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800'
            }`}
          >
            {isPinned ? (
              <ShieldCheck className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            ) : (
              <Shield className="h-4 w-4" />
            )}
            <span>{isPinned ? 'Na DM Screenu' : 'Připnout na DM Screen'}</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setCloneMenuOpen((v) => !v)}
              className="flex h-10 items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 text-sm font-medium text-stone-700 transition hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200 dark:hover:bg-stone-800"
            >
              <Copy className="h-4 w-4" />
              <span>Klonovat</span>
            </button>

            {cloneMenuOpen && (
              <div className="absolute right-0 z-20 mt-2 w-64 rounded-xl border border-stone-200 bg-white p-2 shadow-xl dark:border-stone-700 dark:bg-stone-900">
                <div className="flex items-center justify-between px-2 py-1 text-xs font-semibold text-stone-400">
                  <span>Kam zkopírovat?</span>
                  <button
                    type="button"
                    onClick={() => setCloneMenuOpen(false)}
                    className="rounded p-0.5 hover:bg-stone-100 dark:hover:bg-stone-800"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => void handleClone('global', null)}
                  className="w-full rounded-lg px-2.5 py-2 text-left text-sm hover:bg-stone-100 dark:hover:bg-stone-800"
                >
                  Do globálního Homebrew
                </button>
                {campaigns.length > 0 && (
                  <>
                    <div className="my-1 border-t border-stone-100 dark:border-stone-800" />
                    <div className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                      Do kampaně
                    </div>
                    {campaigns.map((c) => (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => void handleClone('campaign', c.id)}
                        className="w-full truncate rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-stone-100 dark:hover:bg-stone-800"
                      >
                        {c.name}
                      </button>
                    ))}
                  </>
                )}
              </div>
            )}
          </div>

          <Link
            to={`/cards/${card.id}/edit`}
            state={editNavState}
            className="flex h-10 items-center gap-1.5 rounded-xl bg-amber-600 px-3.5 text-sm font-semibold text-white transition hover:bg-amber-700"
          >
            <Pencil className="h-4 w-4" />
            <span>Upravit</span>
          </Link>

          {!card.isSystem && (
            <button
              type="button"
              onClick={() => void handleDelete()}
              title="Smazat kartu"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 text-stone-500 transition hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-stone-700 dark:hover:bg-red-950/50 dark:hover:text-red-400"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Obsah karty */}
      <article
        className={`mt-5 rounded-2xl border border-stone-200 border-t-4 bg-[var(--paper-surface)] p-6 shadow-xs dark:border-stone-800 sm:p-8 ${meta.accentBorderClass}`}
      >
        <CardRenderer card={card} ownerCampaign={ownerCampaign} />
      </article>
    </div>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { AlertTriangle, ArrowLeft, Save, Trash2 } from 'lucide-react';
import { db } from '../db/database';
import {
  createCard,
  deleteCard,
  syncAttachedImageCards,
  updateCard,
} from '../db/cardRepository';
import { deleteMediaIfUnused, saveMediaAsset } from '../db/mediaService';
import { createEmptyDoc } from '../db/repositories';
import { confirmDialog } from '../store/useConfirmStore';
import { useSettingsStore } from '../store/useSettingsStore';
import {
  canUseHistoryBack,
  getRouteNavState,
  goBackOrFallback,
} from '../utils/navigation';
import type {
  Card,
  CardType,
  MediaAsset,
  NoteData,
  RichTextDoc,
  Ruleset,
} from '../types/models';
import {
  CARD_TYPES,
  CARD_TYPE_META,
  createDefaultCardData,
  getNoteSubtype,
} from '../components/cards/cardMeta';
import { CardTypeIcon } from '../components/cards/CardTypeIcon';
import { CardFormFields } from '../components/cards/CardFormFields';
import { CardImageInput } from '../components/cards/CardImageInput';
import { CardLinkPicker } from '../components/cards/CardLinkPicker';
import { RichTextEditor } from '../components/editor/RichTextEditor';

const INPUT_CLASS =
  'w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-stone-700 dark:bg-stone-950';

export function CardEditPage() {
  const { cardId } = useParams<{ cardId: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const defaultRuleset = useSettingsStore((s) => s.defaultRuleset);
  const navState = getRouteNavState(location.state);

  const isEditing = Boolean(cardId);

  const existingCard = useLiveQuery(
    () => (cardId ? db.cards.get(cardId) : undefined),
    [cardId],
  );
  const campaigns = useLiveQuery(
    () => db.campaigns.orderBy('updatedAt').reverse().toArray(),
    [],
  );
  const linkedImageCards = useLiveQuery(async () => {
    if (!cardId) return [];
    const notes = await db.cards.where('type').equals('note').toArray();
    return notes
      .filter(
        (c) =>
          c.type === 'note' &&
          getNoteSubtype(c.data) === 'image' &&
          c.data.relatedCardIds?.includes(cardId),
      )
      .map((c) => c.id);
  }, [cardId]);

  const paramType = searchParams.get('type') as CardType | null;
  const paramCampaignId = searchParams.get('campaignId');
  const paramScope = searchParams.get('scope') as 'global' | 'campaign' | null;

  const initialType: CardType =
    paramType && CARD_TYPES.includes(paramType) ? paramType : 'creature';

  const [type, setType] = useState<CardType>(initialType);
  const [title, setTitle] = useState('');
  const [aliasesRaw, setAliasesRaw] = useState('');
  const [tagsRaw, setTagsRaw] = useState('');
  const [scope, setScope] = useState<'global' | 'campaign'>(
    paramCampaignId ? 'campaign' : paramScope ?? 'global',
  );
  const [campaignId, setCampaignId] = useState<string>(paramCampaignId ?? '');
  const [ruleset, setRuleset] = useState<Ruleset | 'any'>(defaultRuleset);
  const [summary, setSummary] = useState('');
  const [bodyDoc, setBodyDoc] = useState<RichTextDoc>(() => createEmptyDoc());
  const [cardData, setCardData] = useState<Card['data']>(() =>
    createDefaultCardData(initialType),
  );
  const [pendingMedia, setPendingMedia] = useState<MediaAsset | null>(null);
  const [imageRemoved, setImageRemoved] = useState(false);
  const [attachedImageCardIds, setAttachedImageCardIds] = useState<string[]>([]);
  const [initialAttachedImageCardIds, setInitialAttachedImageCardIds] =
    useState<string[]>([]);
  const [initializedImagesFor, setInitializedImagesFor] = useState<
    string | null
  >(null);
  const [initializedFor, setInitializedFor] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isEditing && existingCard && initializedFor !== existingCard.id) {
      setType(existingCard.type);
      setTitle(existingCard.title);
      setAliasesRaw(existingCard.aliases.join(', '));
      setTagsRaw(existingCard.tags.join(', '));
      setScope(existingCard.scope);
      setCampaignId(existingCard.campaignId ?? '');
      setRuleset(existingCard.ruleset);
      setSummary(existingCard.summary ?? '');
      setBodyDoc(existingCard.body ?? createEmptyDoc());
      setCardData(structuredClone(existingCard.data));
      setPendingMedia(null);
      setImageRemoved(false);
      setInitializedFor(existingCard.id);
    }
  }, [isEditing, existingCard, initializedFor]);

  useEffect(() => {
    if (
      isEditing &&
      cardId &&
      linkedImageCards !== undefined &&
      initializedImagesFor !== cardId
    ) {
      setAttachedImageCardIds(linkedImageCards);
      setInitialAttachedImageCardIds(linkedImageCards);
      setInitializedImagesFor(cardId);
    }
  }, [isEditing, cardId, linkedImageCards, initializedImagesFor]);

  if (isEditing && existingCard === undefined) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center text-sm text-stone-500">
        Načítám editor karty…
      </div>
    );
  }

  if (isEditing && existingCard === null) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center">
        <p className="text-stone-500">Karta nebyla nalezena.</p>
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

  const handleTypeChange = (nextType: CardType) => {
    setType(nextType);
    setCardData(createDefaultCardData(nextType));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;

    setSaving(true);
    try {
      const effectiveScope: 'global' | 'campaign' =
        scope === 'campaign' && campaignId ? 'campaign' : 'global';

      let nextImageId: string | undefined = imageRemoved
        ? undefined
        : existingCard?.imageId;
      if (pendingMedia) {
        await saveMediaAsset(pendingMedia);
        nextImageId = pendingMedia.id;
      }

      const payload = {
        type,
        title,
        aliases: aliasesRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        tags: tagsRaw
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        scope: effectiveScope,
        campaignId: effectiveScope === 'campaign' ? campaignId : null,
        ruleset,
        rulePackId: effectiveScope === 'global' ? 'homebrew' : null,
        isSystem: false,
        imageId: nextImageId,
        summary,
        body: bodyDoc,
        data: cardData,
      } as Omit<Card, 'id' | 'plainText' | 'createdAt' | 'updatedAt'>;

      const isImageSubtypeCard =
        type === 'note' && getNoteSubtype(cardData as NoteData) === 'image';

      // Copy-on-Write: úprava systémové SRD karty vytvoří upravenou kopii
      if (isEditing && existingCard && !existingCard.isSystem) {
        const previousImageId = existingCard.imageId;
        await updateCard(existingCard.id, payload);
        if (previousImageId && previousImageId !== nextImageId) {
          await deleteMediaIfUnused(previousImageId, existingCard.id);
        }
        if (!isImageSubtypeCard) {
          await syncAttachedImageCards(
            existingCard.id,
            initialAttachedImageCardIds,
            attachedImageCardIds,
          );
        }
        // Pokud uživatel přišel z detailu téže karty, vrátíme se krokem zpět (žádná smyčka v historii)
        if (
          navState.from?.pathname === `/cards/${existingCard.id}` &&
          navState.from.canGoBack &&
          canUseHistoryBack()
        ) {
          navigate(-1);
        } else {
          const targetFrom = navState.returnAfterSave ?? navState.from;
          navigate(`/cards/${existingCard.id}`, {
            replace: true,
            state: targetFrom ? { from: targetFrom } : undefined,
          });
        }
      } else {
        const created = await createCard({
          ...payload,
          sourceCardId: existingCard?.isSystem ? existingCard.id : undefined,
        });
        if (!isImageSubtypeCard && attachedImageCardIds.length > 0) {
          await syncAttachedImageCards(created.id, [], attachedImageCardIds);
        }
        const targetFrom = navState.returnAfterSave ?? navState.from;
        navigate(`/cards/${created.id}`, {
          replace: true,
          state: targetFrom ? { from: targetFrom } : undefined,
        });
      }
    } finally {
      setSaving(false);
    }
  };

  const fallbackBackUrl = isEditing
    ? `/cards/${cardId}`
    : paramCampaignId
      ? `/campaigns/${paramCampaignId}`
      : '/cards';
  const backLabel = navState.from?.label ?? 'Zpět';
  const handleCancel = () => {
    goBackOrFallback(navigate, navState.from, fallbackBackUrl);
  };

  const handleDelete = async () => {
    if (!existingCard || existingCard.isSystem || saving) return;
    const ok = await confirmDialog({
      title: `Smazat kartu „${existingCard.title}“?`,
      description: 'Karta bude trvale odstraněna z databáze.',
      confirmLabel: 'Smazat kartu',
      variant: 'danger',
    });
    if (!ok) return;
    setSaving(true);
    try {
      await deleteCard(existingCard.id);
      const afterDeleteUrl =
        navState.returnAfterSave?.pathname ??
        (navState.from?.pathname &&
        navState.from.pathname !== `/cards/${existingCard.id}`
          ? navState.from.pathname
          : existingCard.campaignId
            ? `/campaigns/${existingCard.campaignId}`
            : '/cards');
      navigate(afterDeleteUrl, { replace: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={handleCancel}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-600 hover:text-amber-700 dark:text-stone-400 dark:hover:text-amber-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{backLabel}</span>
        </button>
        <h1 className="text-lg font-bold">
          {isEditing ? `Upravit kartu: ${existingCard?.title}` : 'Nová karta'}
        </h1>
      </div>

      {existingCard?.isSystem && (
        <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            Toto je systémová <strong>SRD karta</strong>. Uložením vznikne
            tvoje vlastní upravená kopie (v globálním Homebrew nebo vybrané
            kampani), originální SRD zůstane beze změny.
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-5 space-y-6">
        {/* Výběr typu karty (jen při zakládání nové) */}
        {!isEditing && (
          <section className="rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
            <div className="mb-3 text-xs font-bold uppercase tracking-wider text-stone-400">
              Typ karty
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
              {CARD_TYPES.map((t) => {
                const meta = CARD_TYPE_META[t];
                const active = type === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => handleTypeChange(t)}
                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-xs font-semibold transition ${
                      active
                        ? `${meta.badgeClass} border-amber-500 ring-2 ring-amber-500/30`
                        : 'border-stone-200 text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800'
                    }`}
                  >
                    <CardTypeIcon type={t} className="h-4 w-4" />
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Základní metadata karty */}
        <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <div className="text-xs font-bold uppercase tracking-wider text-stone-400">
            Základní údaje
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-400">
              Název karty *
            </label>
            <input
              type="text"
              required
              autoFocus={!isEditing}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Např. Goblin Boss, Half Cover, Fireball, Kovář Borin…"
              className={`${INPUT_CLASS} text-base font-semibold`}
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                Aliasy pro hledání (oddělené čárkou)
              </label>
              <input
                type="text"
                value={aliasesRaw}
                onChange={(e) => setAliasesRaw(e.target.value)}
                placeholder="Např. Poloviční krytí, Kryt"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                Tagy (oddělené čárkou)
              </label>
              <input
                type="text"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder="combat, undead, hospoda…"
                className={INPUT_CLASS}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                Umístění (Scope)
              </label>
              <select
                value={scope}
                onChange={(e) =>
                  setScope(e.target.value as 'global' | 'campaign')
                }
                className={INPUT_CLASS}
              >
                <option value="global">Globální (všechny kampaně)</option>
                <option value="campaign">Jen konkrétní kampaň</option>
              </select>
            </div>

            {scope === 'campaign' && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                  Kampaň
                </label>
                <select
                  required
                  value={campaignId}
                  onChange={(e) => setCampaignId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">— Vyber kampaň —</option>
                  {(campaigns ?? []).map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-400">
                Edice pravidel
              </label>
              <select
                value={ruleset}
                onChange={(e) => setRuleset(e.target.value as Ruleset | 'any')}
                className={INPUT_CLASS}
              >
                <option value="5e-2014">D&amp;D 5e (2014)</option>
                <option value="5e-2024">D&amp;D 5e (2024)</option>
                <option value="any">Obecné (obě edice)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-400">
              Stručné shrnutí (zobrazí se i na dlaždici DM Screenu)
            </label>
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="1–2 věty vystihující podstatu karty…"
              className={INPUT_CLASS}
            />
          </div>

          <CardImageInput
            existingImageId={existingCard?.imageId}
            pendingMedia={pendingMedia}
            removed={imageRemoved}
            cardTitle={title}
            onSelectPending={(asset) => {
              setPendingMedia(asset);
              setImageRemoved(false);
            }}
            onRemove={() => {
              setPendingMedia(null);
              setImageRemoved(true);
            }}
          />

          {!(type === 'note' && getNoteSubtype(cardData as NoteData) === 'image') && (
            <div className="border-t border-stone-200 pt-4 dark:border-stone-800">
              <CardLinkPicker
                label="Připojené obrázky & mapy (volitelné)"
                targetType="note"
                multiple
                excludeCardId={existingCard?.id}
                filterFn={(c) =>
                  c.type === 'note' && getNoteSubtype(c.data) === 'image'
                }
                selectedIds={attachedImageCardIds}
                onChange={setAttachedImageCardIds}
                placeholder="Připojit existující kartu typu Obrázek / Mapa…"
                emptyHint="Zatím tu není žádná karta typu Poznámka → Obrázek / Mapa."
              />
            </div>
          )}
        </section>

        {/* Typově specifická pole */}
        <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <div className="text-xs font-bold uppercase tracking-wider text-stone-400">
            Detaily: {CARD_TYPE_META[type].label}
          </div>
          <CardFormFields
            type={type}
            data={cardData}
            currentCardId={existingCard?.id}
            onChange={(next) => setCardData(next)}
          />
        </section>

        {/* Volný popis s podporou @pilulek */}
        <section className="space-y-2 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs dark:border-stone-800 dark:bg-stone-900">
          <div className="text-xs font-bold uppercase tracking-wider text-stone-400">
            Volný popis &amp; Poznámky (podporuje @odkazy na jiné karty)
          </div>
          <RichTextEditor
            key={initializedFor ?? 'new-card'}
            compact
            content={bodyDoc}
            campaignId={scope === 'campaign' ? campaignId : null}
            campaignRuleset={ruleset === 'any' ? defaultRuleset : ruleset}
            placeholder="Podrobný popis, pravidlo, poznámky pro DM… Použij @ pro odkaz na jinou kartu."
            onChange={(next) => setBodyDoc(next)}
          />
        </section>

        {/* Spodní lišta uložení */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-8">
          {isEditing && existingCard && !existingCard.isSystem ? (
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleDelete()}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50/70 px-3.5 text-sm font-semibold text-red-700 transition hover:bg-red-100 disabled:opacity-50 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300 dark:hover:bg-red-950/60"
            >
              <Trash2 className="h-4 w-4" />
              <span>Smazat kartu</span>
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleCancel}
              className="rounded-xl px-4 py-2.5 text-sm font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              Zrušit
            </button>
            <button
              type="submit"
              disabled={!title.trim() || saving}
              className="flex h-11 items-center gap-2 rounded-xl bg-amber-600 px-5 text-sm font-semibold text-white shadow-xs transition hover:bg-amber-700 disabled:opacity-50"
            >
              <Save className="h-4 w-4" />
              <span>
                {existingCard?.isSystem
                  ? 'Uložit jako vlastní kopii'
                  : isEditing
                    ? 'Uložit změny'
                    : 'Vytvořit kartu'}
              </span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

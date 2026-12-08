import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  EyeOff,
  Link2,
  Quote,
  Shield,
  Sparkles,
  Swords,
  Zap,
} from 'lucide-react';
import { db } from '../../db/database';
import {
  computeAbilityAttack,
  computeAbilitySave,
  computeSpellcastingStats,
  computeWeaponAttack,
  formatSigned,
  getEffectiveProficiencyBonus,
} from '../../services/dndMath';
import type {
  AbilityData,
  ActionSlot,
  Card,
  CreatureData,
  ItemData,
  LocationData,
  RuleData,
  SpellData,
  StatBlockData,
} from '../../types/models';
import {
  ACTION_SLOTS,
  ATTACK_KINDS,
  CARD_TYPE_META,
  RULE_CATEGORIES,
  extractPlainTextFromRichDoc,
  formatAbilityModifier,
  formatSpellLevel,
  hasRoleplayContent,
} from './cardMeta';
import { CardTypeIcon } from './CardTypeIcon';

interface CardRendererProps {
  card: Card;
  compact?: boolean;
  onCardLinkClick?: (cardId: string) => void;
}

function CardTitleLink({
  card,
  onCardLinkClick,
  className = 'font-bold text-stone-900 hover:text-amber-700 hover:underline dark:text-stone-100 dark:hover:text-amber-400',
}: {
  card: Card;
  onCardLinkClick?: (cardId: string) => void;
  className?: string;
}) {
  if (onCardLinkClick) {
    return (
      <button
        type="button"
        onClick={() => onCardLinkClick(card.id)}
        className={`text-left ${className}`}
      >
        {card.title}
      </button>
    );
  }
  return (
    <Link to={`/cards/${card.id}`} className={className}>
      {card.title}
    </Link>
  );
}

function CardLinkPill({
  card,
  onCardLinkClick,
}: {
  card: Card;
  onCardLinkClick?: (cardId: string) => void;
}) {
  const meta = CARD_TYPE_META[card.type];
  const monsterVariant =
    card.type === 'creature' &&
    !hasRoleplayContent(card.data.roleplay) &&
    card.data.statBlockMode !== 'none';

  const content = (
    <>
      <CardTypeIcon
        type={card.type}
        monsterVariant={monsterVariant}
        className="h-3.5 w-3.5 shrink-0"
      />
      <span>{card.title}</span>
    </>
  );

  const cls = `inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${meta.pillClass}`;

  if (onCardLinkClick) {
    return (
      <button
        type="button"
        onClick={() => onCardLinkClick(card.id)}
        className={cls}
      >
        {content}
      </button>
    );
  }

  return (
    <Link to={`/cards/${card.id}`} className={cls}>
      {content}
    </Link>
  );
}

function LinkedCardsGroup({
  title,
  cardIds,
  onCardLinkClick,
}: {
  title: string;
  cardIds?: string[];
  onCardLinkClick?: (cardId: string) => void;
}) {
  const idsKey = (cardIds ?? []).join(',');
  const cards = useLiveQuery(async () => {
    if (!cardIds || cardIds.length === 0) return [];
    const found = await db.cards.bulkGet(cardIds);
    return found.filter((c): c is Card => Boolean(c));
  }, [idsKey]);

  if (!cards || cards.length === 0) return null;

  return (
    <div>
      <h3 className="mb-1.5 text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
        {title}
      </h3>
      <div className="flex flex-wrap gap-1.5">
        {cards.map((c) => (
          <CardLinkPill
            key={c.id}
            card={c}
            onCardLinkClick={onCardLinkClick}
          />
        ))}
      </div>
    </div>
  );
}

function WeaponActionRow({
  itemCard,
  statBlock,
  onCardLinkClick,
}: {
  itemCard: Extract<Card, { type: 'item' }>;
  statBlock?: StatBlockData;
  onCardLinkClick?: (cardId: string) => void;
}) {
  const weapon = itemCard.data.weapon;
  if (!weapon) return null;
  const computed = computeWeaponAttack(weapon, statBlock);
  const kindLabel =
    weapon.attackKind === 'melee-weapon' ? 'Melee Weapon' : 'Ranged Weapon';

  return (
    <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 px-3 py-2 dark:border-amber-900/50 dark:bg-amber-950/20">
      <div className="flex flex-wrap items-center gap-1.5">
        <Swords className="h-3.5 w-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
        <CardTitleLink card={itemCard} onCardLinkClick={onCardLinkClick} />
        <span className="text-xs italic text-stone-500 dark:text-stone-400">
          ({kindLabel}
          {computed.usedAbilityLabel ? `, ${computed.usedAbilityLabel}` : ''})
        </span>
        {computed.toHitLabel && (
          <span className="rounded-md bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-900 dark:bg-rose-900/50 dark:text-rose-200">
            {computed.toHitLabel}
          </span>
        )}
        {weapon.reachOrRange && (
          <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
            {weapon.reachOrRange}
          </span>
        )}
        {computed.damageLabel && (
          <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900 dark:bg-amber-900/50 dark:text-amber-200">
            {computed.damageLabel}
          </span>
        )}
        {computed.versatileLabel && (
          <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs text-stone-600 dark:bg-stone-800 dark:text-stone-300">
            2H: {computed.versatileLabel}
          </span>
        )}
      </div>
      {itemCard.summary && (
        <p className="mt-1 text-xs text-stone-600 dark:text-stone-400">
          {itemCard.summary}
        </p>
      )}
    </div>
  );
}

function AbilityRow({
  abilityCard,
  statBlock,
  onCardLinkClick,
}: {
  abilityCard: Extract<Card, { type: 'ability' }>;
  statBlock?: StatBlockData;
  onCardLinkClick?: (cardId: string) => void;
}) {
  const { data } = abilityCard;
  const description =
    abilityCard.summary || extractPlainTextFromRichDoc(abilityCard.body);

  if (data.mechanic === 'attack' && data.attack) {
    const computed = computeAbilityAttack(data.attack, statBlock);
    const kindLabel =
      ATTACK_KINDS.find((k) => k.value === data.attack?.kind)?.label ??
      data.attack.kind;

    return (
      <div className="rounded-xl border border-rose-200/70 bg-rose-50/40 px-3 py-2 dark:border-rose-900/50 dark:bg-rose-950/20">
        <div className="flex flex-wrap items-center gap-1.5">
          <Zap className="h-3.5 w-3.5 shrink-0 text-orange-600 dark:text-orange-400" />
          <CardTitleLink card={abilityCard} onCardLinkClick={onCardLinkClick} />
          {data.usage && (
            <span className="rounded bg-stone-200/80 px-1.5 py-0.5 text-[11px] font-semibold text-stone-700 dark:bg-stone-800 dark:text-stone-300">
              {data.usage}
            </span>
          )}
          <span className="text-xs italic text-stone-500 dark:text-stone-400">
            ({kindLabel}
            {computed.usedAbilityLabel ? `, ${computed.usedAbilityLabel}` : ''})
          </span>
          {computed.toHitLabel && (
            <span className="rounded-md bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-900 dark:bg-rose-900/50 dark:text-rose-200">
              {computed.toHitLabel}
            </span>
          )}
          {data.attack.reachOrRange && (
            <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
              {data.attack.reachOrRange}
            </span>
          )}
          {computed.damageLabel && (
            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900 dark:bg-amber-900/50 dark:text-amber-200">
              {computed.damageLabel}
            </span>
          )}
        </div>
        {description && (
          <p className="mt-1 whitespace-pre-wrap text-xs text-stone-700 dark:text-stone-300">
            {description}
          </p>
        )}
      </div>
    );
  }

  if (data.mechanic === 'save' && data.save) {
    const computed = computeAbilitySave(data.save, statBlock);
    return (
      <div className="rounded-xl border border-orange-200/80 bg-orange-50/40 px-3 py-2 dark:border-orange-900/50 dark:bg-orange-950/20">
        <div className="flex flex-wrap items-center gap-1.5">
          <Zap className="h-3.5 w-3.5 shrink-0 text-orange-600 dark:text-orange-400" />
          <CardTitleLink card={abilityCard} onCardLinkClick={onCardLinkClick} />
          {data.usage && (
            <span className="rounded bg-stone-200/80 px-1.5 py-0.5 text-[11px] font-semibold text-stone-700 dark:bg-stone-800 dark:text-stone-300">
              {data.usage}
            </span>
          )}
          <span className="rounded-md bg-orange-100 px-2 py-0.5 text-xs font-bold text-orange-900 dark:bg-orange-900/50 dark:text-orange-200">
            {computed.dcLabel}
          </span>
          {computed.damageLabel && (
            <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900 dark:bg-amber-900/50 dark:text-amber-200">
              {computed.damageLabel}
            </span>
          )}
        </div>
        {description && (
          <p className="mt-1 whitespace-pre-wrap text-xs text-stone-700 dark:text-stone-300">
            {description}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="text-sm leading-relaxed">
      <CardTitleLink
        card={abilityCard}
        onCardLinkClick={onCardLinkClick}
        className="font-bold italic text-stone-900 hover:text-amber-700 hover:underline dark:text-stone-100 dark:hover:text-amber-400"
      />
      {data.usage && (
        <span className="ml-1.5 rounded bg-stone-100 px-1.5 py-0.5 text-[11px] font-semibold text-stone-600 dark:bg-stone-800 dark:text-stone-300">
          {data.usage}
        </span>
      )}
      {description && (
        <span className="whitespace-pre-wrap text-stone-700 dark:text-stone-300">
          . {description}
        </span>
      )}
    </div>
  );
}

function StatBlockCoreView({
  data,
  templateCard,
  onCardLinkClick,
}: {
  data: StatBlockData;
  templateCard?: Card;
  onCardLinkClick?: (cardId: string) => void;
}) {
  const effectivePb = getEffectiveProficiencyBonus(data);
  const abilities: Array<[string, number]> = [
    ['STR', data.abilities.str],
    ['DEX', data.abilities.dex],
    ['CON', data.abilities.con],
    ['INT', data.abilities.int],
    ['WIS', data.abilities.wis],
    ['CHA', data.abilities.cha],
  ];

  const metaRows: Array<[string, string | undefined]> = [
    ['Saving Throws', data.savingThrows],
    ['Skills', data.skills],
    ['Damage Vulnerabilities', data.vulnerabilities],
    ['Damage Resistances', data.resistances],
    ['Damage Immunities', data.immunities],
    ['Condition Immunities', data.conditionImmunities],
    ['Senses', data.senses],
    ['Languages', data.languages],
    ['Challenge', `${data.cr} (PB +${effectivePb})`],
  ];

  return (
    <div className="space-y-4">
      {templateCard && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-stone-200 bg-stone-50/80 px-3 py-2 text-xs dark:border-stone-800 dark:bg-stone-800/50">
          <Shield className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
          <span className="text-stone-600 dark:text-stone-300">
            Statistiky ze šablony:
          </span>
          <CardLinkPill
            card={templateCard}
            onCardLinkClick={onCardLinkClick}
          />
        </div>
      )}

      <p className="text-sm italic text-stone-600 dark:text-stone-400">
        {data.size} {data.creatureType}
        {data.alignment ? `, ${data.alignment}` : ''}
      </p>

      {/* AC / HP / Speed */}
      <div className="grid grid-cols-1 gap-2 rounded-xl border border-rose-200/80 bg-rose-50/50 p-3 text-sm dark:border-rose-900/50 dark:bg-rose-950/20 sm:grid-cols-3">
        <div>
          <span className="font-bold text-rose-900 dark:text-rose-300">AC </span>
          <span>{data.ac}</span>
        </div>
        <div>
          <span className="font-bold text-rose-900 dark:text-rose-300">HP </span>
          <span>{data.hp}</span>
        </div>
        <div>
          <span className="font-bold text-rose-900 dark:text-rose-300">
            Speed{' '}
          </span>
          <span>{data.speed}</span>
        </div>
      </div>

      {/* 6 Abilities */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
        {abilities.map(([label, score]) => (
          <div
            key={label}
            className="rounded-xl border border-stone-200 bg-stone-50/80 p-2 text-center dark:border-stone-800 dark:bg-stone-800/60"
          >
            <div className="text-[11px] font-bold tracking-wider text-stone-500 dark:text-stone-400">
              {label}
            </div>
            <div className="mt-0.5 text-sm font-bold text-stone-900 dark:text-stone-100">
              {score}{' '}
              <span className="font-semibold text-amber-700 dark:text-amber-400">
                ({formatAbilityModifier(score)})
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Secondary stats */}
      <div className="space-y-1 border-y border-stone-200 py-3 text-sm dark:border-stone-800">
        {metaRows.map(([label, value]) =>
          value ? (
            <div key={label}>
              <span className="font-semibold text-stone-900 dark:text-stone-100">
                {label}:{' '}
              </span>
              <span className="text-stone-700 dark:text-stone-300">{value}</span>
            </div>
          ) : null,
        )}
      </div>
    </div>
  );
}

function CreatureBlock({
  data,
  onCardLinkClick,
}: {
  data: CreatureData;
  onCardLinkClick?: (cardId: string) => void;
}) {
  const depsKey = [
    data.statBlockMode,
    data.statBlockTemplateId ?? '',
    (data.itemCardIds ?? []).join(','),
    (data.abilityCardIds ?? []).join(','),
    (data.spellCardIds ?? []).join(','),
  ].join('|');

  const resolved = useLiveQuery(async () => {
    const templateCard =
      data.statBlockMode === 'template' && data.statBlockTemplateId
        ? await db.cards.get(data.statBlockTemplateId)
        : undefined;

    const templateData =
      templateCard && templateCard.type === 'creature'
        ? templateCard.data
        : undefined;

    const mergeIds = (base?: string[], extra?: string[]) =>
      Array.from(new Set([...(base ?? []), ...(extra ?? [])]));

    const itemIds = mergeIds(templateData?.itemCardIds, data.itemCardIds);
    const abilityIds = mergeIds(
      templateData?.abilityCardIds,
      data.abilityCardIds,
    );
    const spellIds = mergeIds(templateData?.spellCardIds, data.spellCardIds);

    const [itemsRaw, abilitiesRaw, spellsRaw] = await Promise.all([
      itemIds.length
        ? db.cards.bulkGet(itemIds)
        : Promise.resolve([] as Array<Card | undefined>),
      abilityIds.length
        ? db.cards.bulkGet(abilityIds)
        : Promise.resolve([] as Array<Card | undefined>),
      spellIds.length
        ? db.cards.bulkGet(spellIds)
        : Promise.resolve([] as Array<Card | undefined>),
    ]);

    const items: Array<Extract<Card, { type: 'item' }>> = [];
    for (const c of itemsRaw) {
      if (c && c.type === 'item') items.push(c);
    }

    const abilities: Array<Extract<Card, { type: 'ability' }>> = [];
    for (const c of abilitiesRaw) {
      if (c && c.type === 'ability') abilities.push(c);
    }

    const spells: Array<Extract<Card, { type: 'spell' }>> = [];
    for (const c of spellsRaw) {
      if (c && c.type === 'spell') spells.push(c);
    }
    spells.sort(
      (a, b) => a.data.level - b.data.level || a.title.localeCompare(b.title),
    );

    const statBlock =
      data.statBlockMode === 'inline'
        ? data.statBlock
        : data.statBlockMode === 'template'
          ? templateData?.statBlock
          : undefined;

    return { templateCard, statBlock, items, abilities, spells };
  }, [depsKey]);

  const showRoleplay = hasRoleplayContent(data.roleplay);
  const statBlock = resolved?.statBlock;
  const weaponItems = (resolved?.items ?? []).filter((i) => Boolean(i.data.weapon));
  const gearItems = (resolved?.items ?? []).filter((i) => !i.data.weapon);
  const abilities = resolved?.abilities ?? [];
  const spells = resolved?.spells ?? [];
  const spellcastingStats = computeSpellcastingStats(statBlock);

  const abilitiesBySlot = (slot: ActionSlot) =>
    abilities.filter((a) => a.data.slot === slot);

  const traits = abilitiesBySlot('trait');
  const actions = abilitiesBySlot('action');
  const bonusActions = abilitiesBySlot('bonus-action');
  const reactions = abilitiesBySlot('reaction');
  const legendaryActions = abilitiesBySlot('legendary');

  return (
    <div className="space-y-5 text-sm">
      {/* 1. Roleplay */}
      {showRoleplay && data.roleplay && (
        <div className="space-y-3">
          {(data.roleplay.role || data.roleplay.race) && (
            <div className="flex flex-wrap gap-2">
              {data.roleplay.role && (
                <span className="rounded-lg bg-blue-50 px-2.5 py-1 font-medium text-blue-800 dark:bg-blue-950/60 dark:text-blue-200">
                  {data.roleplay.role}
                </span>
              )}
              {data.roleplay.race && (
                <span className="rounded-lg bg-stone-100 px-2.5 py-1 text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                  {data.roleplay.race}
                </span>
              )}
            </div>
          )}

          {data.roleplay.appearance && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Vzhled &amp; hlas
              </h3>
              <p className="mt-1 whitespace-pre-wrap text-stone-700 dark:text-stone-300">
                {data.roleplay.appearance}
              </p>
            </div>
          )}

          {data.roleplay.motivation && (
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Motivace &amp; chování
              </h3>
              <p className="mt-1 whitespace-pre-wrap text-stone-700 dark:text-stone-300">
                {data.roleplay.motivation}
              </p>
            </div>
          )}

          {data.roleplay.secret && (
            <div className="rounded-xl border border-amber-300/70 bg-amber-50/70 p-3.5 dark:border-amber-800/70 dark:bg-amber-950/30">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                <EyeOff className="h-3.5 w-3.5" />
                Tajemství (jen pro DM)
              </div>
              <p className="mt-1 whitespace-pre-wrap text-stone-800 dark:text-stone-200">
                {data.roleplay.secret}
              </p>
            </div>
          )}
        </div>
      )}

      {/* Lokace */}
      {data.locationCardIds && data.locationCardIds.length > 0 && (
        <LinkedCardsGroup
          title="Lokace"
          cardIds={data.locationCardIds}
          onCardLinkClick={onCardLinkClick}
        />
      )}

      {/* 2. Základní statistiky (inline nebo ze šablony) */}
      {statBlock && (
        <div
          className={
            showRoleplay || (data.locationCardIds && data.locationCardIds.length > 0)
              ? 'border-t border-stone-200 pt-5 dark:border-stone-800'
              : ''
          }
        >
          <StatBlockCoreView
            data={statBlock}
            templateCard={
              data.statBlockMode === 'template'
                ? resolved?.templateCard
                : undefined
            }
            onCardLinkClick={onCardLinkClick}
          />
        </div>
      )}

      {/* 3. Automaticky složené & přepočítané bojové sekce z karet */}
      {traits.length > 0 && (
        <section className="space-y-2">
          <h3 className="border-b border-rose-800/30 pb-1 text-sm font-bold uppercase tracking-wider text-rose-900 dark:border-rose-400/30 dark:text-rose-300">
            Traits
          </h3>
          <div className="space-y-2">
            {traits.map((ab) => (
              <AbilityRow
                key={ab.id}
                abilityCard={ab}
                statBlock={statBlock}
                onCardLinkClick={onCardLinkClick}
              />
            ))}
          </div>
        </section>
      )}

      {(weaponItems.length > 0 || actions.length > 0) && (
        <section className="space-y-2">
          <h3 className="border-b border-rose-800/30 pb-1 text-sm font-bold uppercase tracking-wider text-rose-900 dark:border-rose-400/30 dark:text-rose-300">
            Actions
          </h3>
          <div className="space-y-2">
            {weaponItems.map((item) => (
              <WeaponActionRow
                key={item.id}
                itemCard={item}
                statBlock={statBlock}
                onCardLinkClick={onCardLinkClick}
              />
            ))}
            {actions.map((ab) => (
              <AbilityRow
                key={ab.id}
                abilityCard={ab}
                statBlock={statBlock}
                onCardLinkClick={onCardLinkClick}
              />
            ))}
          </div>
        </section>
      )}

      {bonusActions.length > 0 && (
        <section className="space-y-2">
          <h3 className="border-b border-rose-800/30 pb-1 text-sm font-bold uppercase tracking-wider text-rose-900 dark:border-rose-400/30 dark:text-rose-300">
            Bonus Actions
          </h3>
          <div className="space-y-2">
            {bonusActions.map((ab) => (
              <AbilityRow
                key={ab.id}
                abilityCard={ab}
                statBlock={statBlock}
                onCardLinkClick={onCardLinkClick}
              />
            ))}
          </div>
        </section>
      )}

      {reactions.length > 0 && (
        <section className="space-y-2">
          <h3 className="border-b border-rose-800/30 pb-1 text-sm font-bold uppercase tracking-wider text-rose-900 dark:border-rose-400/30 dark:text-rose-300">
            Reactions
          </h3>
          <div className="space-y-2">
            {reactions.map((ab) => (
              <AbilityRow
                key={ab.id}
                abilityCard={ab}
                statBlock={statBlock}
                onCardLinkClick={onCardLinkClick}
              />
            ))}
          </div>
        </section>
      )}

      {legendaryActions.length > 0 && (
        <section className="space-y-2">
          <h3 className="border-b border-rose-800/30 pb-1 text-sm font-bold uppercase tracking-wider text-rose-900 dark:border-rose-400/30 dark:text-rose-300">
            Legendary Actions
          </h3>
          <div className="space-y-2">
            {legendaryActions.map((ab) => (
              <AbilityRow
                key={ab.id}
                abilityCard={ab}
                statBlock={statBlock}
                onCardLinkClick={onCardLinkClick}
              />
            ))}
          </div>
        </section>
      )}

      {/* 4. Spelly (s vypočítaným Spell Save DC & Attack Bonus) */}
      {spells.length > 0 && (
        <section className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-purple-800/30 pb-1 dark:border-purple-400/30">
            <h3 className="flex items-center gap-1.5 text-sm font-bold uppercase tracking-wider text-purple-900 dark:text-purple-300">
              <Sparkles className="h-3.5 w-3.5" />
              Spellcasting
            </h3>
            {spellcastingStats && (
              <div className="flex items-center gap-1.5 text-xs font-bold">
                <span className="rounded-md bg-purple-100 px-2 py-0.5 text-purple-900 dark:bg-purple-900/50 dark:text-purple-200">
                  {spellcastingStats.abilityLabel} · Save DC{' '}
                  {spellcastingStats.dc}
                </span>
                <span className="rounded-md bg-rose-100 px-2 py-0.5 text-rose-900 dark:bg-rose-900/50 dark:text-rose-200">
                  {formatSigned(spellcastingStats.attackBonus)} to hit
                </span>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            {spells.map((spell) => (
              <div
                key={spell.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-purple-200/70 bg-purple-50/35 px-3 py-2 dark:border-purple-900/40 dark:bg-purple-950/20"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded bg-purple-100 px-1.5 py-0.5 text-[11px] font-bold text-purple-900 dark:bg-purple-900/50 dark:text-purple-200">
                    {spell.data.level === 0 ? 'Cantrip' : `Lvl ${spell.data.level}`}
                  </span>
                  <CardTitleLink
                    card={spell}
                    onCardLinkClick={onCardLinkClick}
                  />
                  {spell.data.concentration && (
                    <span className="rounded bg-stone-200/80 px-1.5 py-0.5 text-[10px] font-semibold text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                      Conc.
                    </span>
                  )}
                </div>
                <span className="text-xs text-stone-500 dark:text-stone-400">
                  {spell.data.castingTime} · {spell.data.range}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* 5. Ostatní nezbraňové itemy / vybavení */}
      {gearItems.length > 0 && (
        <section className="space-y-2 border-t border-stone-200 pt-4 dark:border-stone-800">
          <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
            Ostatní vybavení &amp; Itemy
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {gearItems.map((item) => (
              <CardLinkPill
                key={item.id}
                card={item}
                onCardLinkClick={onCardLinkClick}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function AbilityStandaloneBlock({ data }: { data: AbilityData }) {
  const slotInfo = ACTION_SLOTS.find((s) => s.value === data.slot);

  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-lg bg-orange-100 px-2.5 py-1 text-xs font-semibold text-orange-900 dark:bg-orange-900/40 dark:text-orange-200">
          Slot: {slotInfo?.label ?? data.slot}
        </span>
        {data.usage && (
          <span className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-700 dark:bg-stone-800 dark:text-stone-300">
            {data.usage}
          </span>
        )}
      </div>

      {data.mechanic === 'attack' && data.attack && (
        <div className="rounded-xl border border-rose-200/80 bg-rose-50/40 p-3.5 dark:border-rose-900/50 dark:bg-rose-950/20">
          <div className="text-xs font-bold uppercase tracking-wider text-rose-900 dark:text-rose-300">
            Přepočítávaný útok
          </div>
          <div className="mt-1.5 flex flex-wrap gap-2 text-xs">
            <span className="rounded bg-white px-2 py-1 font-semibold dark:bg-stone-900">
              {ATTACK_KINDS.find((k) => k.value === data.attack?.kind)?.label}
            </span>
            <span className="rounded bg-white px-2 py-1 font-semibold dark:bg-stone-900">
              Atribut: {data.attack.ability.toUpperCase()}
            </span>
            <span className="rounded bg-white px-2 py-1 font-semibold dark:bg-stone-900">
              Dosah: {data.attack.reachOrRange}
            </span>
            <span className="rounded bg-amber-100 px-2 py-1 font-bold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
              {data.attack.damageDice} {data.attack.damageType}
              {data.attack.extraDamage ? ` ${data.attack.extraDamage}` : ''}
            </span>
          </div>
        </div>
      )}

      {data.mechanic === 'save' && data.save && (
        <div className="rounded-xl border border-orange-200/80 bg-orange-50/40 p-3.5 dark:border-orange-900/50 dark:bg-orange-950/20">
          <div className="text-xs font-bold uppercase tracking-wider text-orange-900 dark:text-orange-300">
            Přepočítávaný Saving Throw
          </div>
          <div className="mt-1.5 flex flex-wrap gap-2 text-xs">
            <span className="rounded bg-white px-2 py-1 font-semibold dark:bg-stone-900">
              {computeAbilitySave(data.save).dcLabel}
            </span>
            {data.save.damageDice && (
              <span className="rounded bg-amber-100 px-2 py-1 font-bold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                {data.save.damageDice} {data.save.damageType}
                {data.save.halfOnSuccess ? ' (half on save)' : ''}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SpellBlock({ data }: { data: SpellData }) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="italic text-stone-600 dark:text-stone-400">
          {formatSpellLevel(data.level, data.school)}
        </span>
        {data.concentration && (
          <span className="rounded-md bg-purple-100 px-2 py-0.5 text-xs font-semibold text-purple-800 dark:bg-purple-900/40 dark:text-purple-200">
            Concentration
          </span>
        )}
        {data.ritual && (
          <span className="rounded-md bg-indigo-100 px-2 py-0.5 text-xs font-semibold text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-200">
            Ritual
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2 rounded-xl border border-purple-200/80 bg-purple-50/40 p-3.5 text-sm dark:border-purple-900/50 dark:bg-purple-950/20 sm:grid-cols-2">
        <div>
          <span className="font-semibold">Casting Time: </span>
          <span>{data.castingTime}</span>
        </div>
        <div>
          <span className="font-semibold">Range: </span>
          <span>{data.range}</span>
        </div>
        <div>
          <span className="font-semibold">Components: </span>
          <span>{data.components}</span>
        </div>
        <div>
          <span className="font-semibold">Duration: </span>
          <span>{data.duration}</span>
        </div>
      </div>

      {data.classes && data.classes.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-semibold text-stone-500 dark:text-stone-400">
            Classes:
          </span>
          {data.classes.map((cls) => (
            <span
              key={cls}
              className="rounded-md bg-stone-100 px-2 py-0.5 font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300"
            >
              {cls}
            </span>
          ))}
        </div>
      )}

      {data.higherLevels && (
        <div className="rounded-xl border border-stone-200 bg-stone-50/80 p-3 text-sm dark:border-stone-800 dark:bg-stone-800/50">
          <span className="font-bold">At Higher Levels: </span>
          <span className="whitespace-pre-wrap text-stone-700 dark:text-stone-300">
            {data.higherLevels}
          </span>
        </div>
      )}
    </div>
  );
}

function LocationBlock({
  data,
  onCardLinkClick,
}: {
  data: LocationData;
  onCardLinkClick?: (cardId: string) => void;
}) {
  const hasLinked = Boolean(
    (data.creatureCardIds && data.creatureCardIds.length > 0) ||
      (data.itemCardIds && data.itemCardIds.length > 0),
  );

  return (
    <div className="space-y-4 text-sm">
      {data.region && (
        <div className="text-xs font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
          Oblast: {data.region}
        </div>
      )}

      {data.readAloud && (
        <div className="rounded-xl border-l-4 border-emerald-600 bg-emerald-50/60 p-4 dark:border-emerald-500 dark:bg-emerald-950/25">
          <div className="mb-1 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
            <Quote className="h-3.5 w-3.5" />
            Popis pro hráče (Read-aloud)
          </div>
          <p className="whitespace-pre-wrap italic leading-relaxed text-stone-800 dark:text-stone-200">
            {data.readAloud}
          </p>
        </div>
      )}

      {data.secretsAndTraps && (
        <div className="rounded-xl border border-amber-300/70 bg-amber-50/70 p-3.5 dark:border-amber-800/70 dark:bg-amber-950/30">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
            <EyeOff className="h-3.5 w-3.5" />
            Tajemství, pasti &amp; DM poznámky
          </div>
          <p className="mt-1 whitespace-pre-wrap text-stone-800 dark:text-stone-200">
            {data.secretsAndTraps}
          </p>
        </div>
      )}

      {hasLinked && (
        <div className="space-y-3 rounded-xl border border-stone-200/80 bg-stone-50/50 p-3.5 dark:border-stone-800 dark:bg-stone-800/30">
          <LinkedCardsGroup
            title="Postavy & Tvorové v lokaci"
            cardIds={data.creatureCardIds}
            onCardLinkClick={onCardLinkClick}
          />
          <LinkedCardsGroup
            title="Itemy & Poklady"
            cardIds={data.itemCardIds}
            onCardLinkClick={onCardLinkClick}
          />
        </div>
      )}
    </div>
  );
}

function ItemBlock({ data }: { data: ItemData }) {
  const weaponComputed = data.weapon
    ? computeWeaponAttack(data.weapon)
    : undefined;

  return (
    <div className="space-y-3 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        {data.category && (
          <span className="rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-700 dark:bg-stone-800 dark:text-stone-300">
            {data.category}
          </span>
        )}
        {data.rarity && (
          <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
            {data.rarity}
          </span>
        )}
        {data.attunement && (
          <span className="rounded-lg bg-purple-100 px-2.5 py-1 text-xs font-semibold text-purple-800 dark:bg-purple-900/40 dark:text-purple-200">
            Requires Attunement
          </span>
        )}
      </div>

      {data.weapon && weaponComputed && (
        <div className="rounded-xl border border-amber-200/80 bg-amber-50/50 p-3.5 dark:border-amber-900/50 dark:bg-amber-950/20">
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-900 dark:text-amber-300">
            <Swords className="h-3.5 w-3.5" />
            Profil zbraně (automatický přepočet na postavě)
          </div>
          <div className="mt-2 flex flex-wrap gap-2 text-xs">
            <span className="rounded bg-white px-2 py-1 font-semibold dark:bg-stone-900">
              {data.weapon.attackKind === 'melee-weapon'
                ? 'Melee Weapon'
                : 'Ranged Weapon'}
            </span>
            <span className="rounded bg-white px-2 py-1 font-semibold dark:bg-stone-900">
              Atribut: {data.weapon.ability.toUpperCase()}
            </span>
            <span className="rounded bg-white px-2 py-1 font-semibold dark:bg-stone-900">
              {data.weapon.reachOrRange}
            </span>
            {weaponComputed.damageLabel && (
              <span className="rounded bg-amber-100 px-2 py-1 font-bold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                {weaponComputed.damageLabel}
              </span>
            )}
            {weaponComputed.versatileLabel && (
              <span className="rounded bg-stone-100 px-2 py-1 text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                2H: {weaponComputed.versatileLabel}
              </span>
            )}
            {weaponComputed.toHitLabel && (
              <span className="rounded bg-rose-100 px-2 py-1 font-bold text-rose-900 dark:bg-rose-900/40 dark:text-rose-200">
                {weaponComputed.toHitLabel}
              </span>
            )}
          </div>
        </div>
      )}

      {(data.cost || data.weight || data.properties) && (
        <div className="grid grid-cols-1 gap-2 rounded-xl border border-stone-200 bg-stone-50/70 p-3 dark:border-stone-800 dark:bg-stone-800/50 sm:grid-cols-3">
          {data.cost && (
            <div>
              <span className="font-semibold">Cost: </span>
              <span>{data.cost}</span>
            </div>
          )}
          {data.weight && (
            <div>
              <span className="font-semibold">Weight: </span>
              <span>{data.weight}</span>
            </div>
          )}
          {data.properties && (
            <div className="sm:col-span-3">
              <span className="font-semibold">Properties: </span>
              <span>{data.properties}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function RuleBlock({ data }: { data: RuleData }) {
  const catLabel =
    RULE_CATEGORIES.find((c) => c.value === data.category)?.label ??
    data.category;

  return (
    <div className="space-y-4 text-sm">
      <div className="inline-flex rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-700 dark:bg-stone-800 dark:text-stone-300">
        {catLabel}
      </div>

      {data.quickTable && data.quickTable.headers.length > 0 && (
        <div className="overflow-x-auto rounded-xl border border-stone-200 dark:border-stone-800">
          <table className="w-full border-collapse text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-stone-200 bg-stone-100/80 dark:border-stone-800 dark:bg-stone-800/80">
                {data.quickTable.headers.map((header, i) => (
                  <th
                    key={i}
                    className="px-3 py-2 font-semibold text-stone-800 dark:text-stone-200"
                  >
                    {header}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.quickTable.rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className="border-b border-stone-100 last:border-b-0 dark:border-stone-800/70"
                >
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className="px-3 py-2 text-stone-700 dark:text-stone-300"
                    >
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function BacklinksSection({
  cardId,
  onCardLinkClick,
}: {
  cardId: string;
  onCardLinkClick?: (cardId: string) => void;
}) {
  const backlinks = useLiveQuery(async () => {
    const all = await db.cards.toArray();
    return all.filter((other) => {
      if (other.id === cardId) return false;
      if (other.type === 'creature') {
        return (
          other.data.statBlockTemplateId === cardId ||
          other.data.locationCardIds?.includes(cardId) ||
          other.data.itemCardIds?.includes(cardId) ||
          other.data.abilityCardIds?.includes(cardId) ||
          other.data.spellCardIds?.includes(cardId)
        );
      }
      if (other.type === 'location') {
        return (
          other.data.creatureCardIds?.includes(cardId) ||
          other.data.itemCardIds?.includes(cardId)
        );
      }
      return false;
    });
  }, [cardId]);

  if (!backlinks || backlinks.length === 0) return null;

  return (
    <section className="space-y-2 border-t border-stone-200 pt-4 dark:border-stone-800">
      <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-stone-400">
        <Link2 className="h-3.5 w-3.5" />
        <span>Provázáno z jiných karet ({backlinks.length})</span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {backlinks.map((other) => (
          <CardLinkPill
            key={other.id}
            card={other}
            onCardLinkClick={onCardLinkClick}
          />
        ))}
      </div>
    </section>
  );
}

export function CardRenderer({
  card,
  compact = false,
  onCardLinkClick,
}: CardRendererProps) {
  const meta = CARD_TYPE_META[card.type];
  const bodyText = extractPlainTextFromRichDoc(card.body);
  const monsterVariant =
    card.type === 'creature' &&
    !hasRoleplayContent(card.data.roleplay) &&
    card.data.statBlockMode !== 'none';

  return (
    <div className={compact ? 'space-y-3' : 'space-y-5'}>
      {!compact && (
        <header className="space-y-2 border-b border-stone-200 pb-4 dark:border-stone-800">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-semibold ${meta.badgeClass}`}
            >
              <CardTypeIcon
                type={card.type}
                monsterVariant={monsterVariant}
                className="h-3.5 w-3.5"
              />
              {meta.label}
            </span>

            {card.ruleset !== 'any' && (
              <span className="rounded-md bg-stone-100 px-2 py-1 text-xs font-medium text-stone-600 dark:bg-stone-800 dark:text-stone-400">
                {card.ruleset === '5e-2014' ? '5e 2014' : '5e 2024'}
              </span>
            )}

            {card.isSystem && (
              <span className="rounded-md bg-stone-100 px-2 py-1 text-xs font-medium text-stone-500 dark:bg-stone-800 dark:text-stone-400">
                SRD
              </span>
            )}
          </div>

          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
            {card.title}
          </h1>

          {card.aliases.length > 0 && (
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Aliasy: {card.aliases.join(', ')}
            </p>
          )}
        </header>
      )}

      {card.summary && (
        <p className="rounded-xl bg-stone-50 px-3.5 py-2.5 text-sm font-medium text-stone-700 dark:bg-stone-800/60 dark:text-stone-200">
          {card.summary}
        </p>
      )}

      {/* Typově specifická sekce */}
      {card.type === 'creature' && (
        <CreatureBlock data={card.data} onCardLinkClick={onCardLinkClick} />
      )}
      {card.type === 'ability' && <AbilityStandaloneBlock data={card.data} />}
      {card.type === 'spell' && <SpellBlock data={card.data} />}
      {card.type === 'location' && (
        <LocationBlock data={card.data} onCardLinkClick={onCardLinkClick} />
      )}
      {card.type === 'item' && <ItemBlock data={card.data} />}
      {card.type === 'rule' && <RuleBlock data={card.data} />}
      {card.type === 'note' && card.data.category && (
        <div className="inline-flex rounded-lg bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 dark:bg-teal-950/60 dark:text-teal-200">
          {card.data.category}
        </div>
      )}

      {/* Volný text / popis */}
      {bodyText && (
        <section className="space-y-1.5 border-t border-stone-200 pt-4 dark:border-stone-800">
          {!compact && (
            <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Popis &amp; Poznámky
            </h3>
          )}
          <div className="whitespace-pre-wrap text-sm leading-relaxed text-stone-700 dark:text-stone-300">
            {bodyText}
          </div>
        </section>
      )}

      {/* Automatické zpětné vazby */}
      <BacklinksSection cardId={card.id} onCardLinkClick={onCardLinkClick} />

      {/* Tagy */}
      {card.tags.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-2">
          {card.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs text-stone-600 dark:bg-stone-800 dark:text-stone-400"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { EyeOff, Link2, Quote, Shield } from 'lucide-react';
import { db } from '../../db/database';
import type {
  Card,
  CreatureData,
  ItemData,
  LocationData,
  NamedEntry,
  RuleData,
  SpellData,
  StatBlockData,
} from '../../types/models';
import {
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

function EntrySection({
  title,
  entries,
}: {
  title: string;
  entries?: NamedEntry[];
}) {
  if (!entries || entries.length === 0) return null;

  return (
    <section className="space-y-2">
      <h3 className="border-b border-red-800/30 pb-1 text-sm font-bold uppercase tracking-wider text-red-900 dark:border-red-400/30 dark:text-red-300">
        {title}
      </h3>
      <div className="space-y-2.5 text-sm leading-relaxed">
        {entries.map((entry, idx) => {
          const attackLabel = entry.attack
            ? ATTACK_KINDS.find((k) => k.value === entry.attack?.kind)?.label ??
              entry.attack.kind
            : null;
          return (
            <div key={`${entry.name}-${idx}`} className="space-y-1">
              {entry.attack ? (
                <div className="rounded-xl border border-rose-200/70 bg-rose-50/40 px-3 py-2 dark:border-rose-900/50 dark:bg-rose-950/20">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-bold text-stone-900 dark:text-stone-100">
                      {entry.name}
                    </span>
                    <span className="text-xs italic text-stone-500 dark:text-stone-400">
                      ({attackLabel})
                    </span>
                    {entry.attack.toHit && (
                      <span className="rounded-md bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-900 dark:bg-rose-900/50 dark:text-rose-200">
                        {entry.attack.toHit} to hit
                      </span>
                    )}
                    {entry.attack.reachOrRange && (
                      <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
                        {entry.attack.reachOrRange}
                      </span>
                    )}
                    {entry.attack.damage && (
                      <span className="rounded-md bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900 dark:bg-amber-900/40 dark:text-amber-200">
                        {entry.attack.damage} {entry.attack.damageType}
                        {entry.attack.extraDamage
                          ? ` ${entry.attack.extraDamage}`
                          : ''}
                      </span>
                    )}
                  </div>
                  {entry.description && (
                    <p className="mt-1 whitespace-pre-wrap text-xs text-stone-700 dark:text-stone-300">
                      {entry.description}
                    </p>
                  )}
                </div>
              ) : (
                <p className="whitespace-pre-wrap">
                  <span className="font-bold italic text-stone-900 dark:text-stone-100">
                    {entry.name}.
                  </span>{' '}
                  <span className="text-stone-700 dark:text-stone-300">
                    {entry.description}
                  </span>
                </p>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function StatBlockView({
  data,
  templateCard,
  onCardLinkClick,
}: {
  data: StatBlockData;
  templateCard?: Card;
  onCardLinkClick?: (cardId: string) => void;
}) {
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
    ['Challenge', data.cr],
  ];

  return (
    <div className="space-y-4">
      {templateCard && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-stone-200 bg-stone-50/80 px-3 py-2 text-xs dark:border-stone-800 dark:bg-stone-800/50">
          <div className="flex items-center gap-1.5 text-stone-600 dark:text-stone-300">
            <Shield className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
            <span>Stat Block ze šablony:</span>
            <CardLinkPill
              card={templateCard}
              onCardLinkClick={onCardLinkClick}
            />
          </div>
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

      <EntrySection title="Traits" entries={data.traits} />
      <EntrySection title="Actions" entries={data.actions} />
      <EntrySection title="Bonus Actions" entries={data.bonusActions} />
      <EntrySection title="Reactions" entries={data.reactions} />
      <EntrySection title="Legendary Actions" entries={data.legendaryActions} />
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
  const templateCard = useLiveQuery(
    () =>
      data.statBlockMode === 'template' && data.statBlockTemplateId
        ? db.cards.get(data.statBlockTemplateId)
        : undefined,
    [data.statBlockMode, data.statBlockTemplateId],
  );

  const showRoleplay = hasRoleplayContent(data.roleplay);
  const resolvedStatBlock =
    data.statBlockMode === 'inline'
      ? data.statBlock
      : data.statBlockMode === 'template' &&
          templateCard?.type === 'creature' &&
          templateCard.data.statBlock
        ? templateCard.data.statBlock
        : undefined;

  const hasLinkedCards = Boolean(
    (data.locationCardIds && data.locationCardIds.length > 0) ||
      (data.itemCardIds && data.itemCardIds.length > 0) ||
      (data.spellCardIds && data.spellCardIds.length > 0),
  );

  return (
    <div className="space-y-5 text-sm">
      {/* Sekce 1: Roleplay */}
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

      {/* Sekce 2: Provázané Lokace, Itemy, Spelly */}
      {hasLinkedCards && (
        <div className="space-y-3 rounded-xl border border-stone-200/80 bg-stone-50/50 p-3.5 dark:border-stone-800 dark:bg-stone-800/30">
          <LinkedCardsGroup
            title="Lokace"
            cardIds={data.locationCardIds}
            onCardLinkClick={onCardLinkClick}
          />
          <LinkedCardsGroup
            title="Itemy & Vybavení"
            cardIds={data.itemCardIds}
            onCardLinkClick={onCardLinkClick}
          />
          <LinkedCardsGroup
            title="Spelly"
            cardIds={data.spellCardIds}
            onCardLinkClick={onCardLinkClick}
          />
        </div>
      )}

      {/* Sekce 3: Stat Block (inline nebo ze šablony) */}
      {resolvedStatBlock && (
        <div
          className={
            showRoleplay || hasLinkedCards
              ? 'border-t border-stone-200 pt-5 dark:border-stone-800'
              : ''
          }
        >
          <StatBlockView
            data={resolvedStatBlock}
            templateCard={
              data.statBlockMode === 'template' ? templateCard : undefined
            }
            onCardLinkClick={onCardLinkClick}
          />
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

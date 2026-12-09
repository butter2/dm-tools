import { Link } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/database';
import {
  computeAttackBadge,
  computeDamageOrHealRow,
  computeSaveBadge,
  hasCombatEffectContent,
} from '../../services/dndMath';
import type {
  CombatEffect,
  ConditionName,
  StatBlockData,
} from '../../types/models';
import { ATTACK_KINDS, normalizeSearchText } from './cardMeta';

function ConditionChip({
  condition,
  conditionCardId,
  onCardLinkClick,
}: {
  condition: ConditionName;
  conditionCardId?: string;
  onCardLinkClick?: (cardId: string) => void;
}) {
  const cls =
    'inline-flex items-center rounded-md bg-fuchsia-100 px-2 py-0.5 text-xs font-bold text-fuchsia-900 dark:bg-fuchsia-900/40 dark:text-fuchsia-200';

  if (conditionCardId) {
    if (onCardLinkClick) {
      return (
        <button
          type="button"
          onClick={() => onCardLinkClick(conditionCardId)}
          title={`Otevřít pravidlo kondice ${condition}`}
          className={`${cls} underline decoration-fuchsia-400/70 underline-offset-2 hover:bg-fuchsia-200 dark:hover:bg-fuchsia-900/70`}
        >
          {condition}
        </button>
      );
    }
    return (
      <Link
        to={`/cards/${conditionCardId}`}
        title={`Otevřít pravidlo kondice ${condition}`}
        className={`${cls} underline decoration-fuchsia-400/70 underline-offset-2 hover:bg-fuchsia-200 dark:hover:bg-fuchsia-900/70`}
      >
        {condition}
      </Link>
    );
  }

  return <span className={cls}>{condition}</span>;
}

export function CombatEffectBadges({
  effect,
  statBlock,
  extraRange,
  onCardLinkClick,
}: {
  effect?: CombatEffect;
  statBlock?: StatBlockData;
  /** Např. u Spellu můžeme předat spell.range, pokud effect.reachOrRange je prázdné */
  extraRange?: string;
  onCardLinkClick?: (cardId: string) => void;
}) {
  const condKey = (effect?.conditions ?? []).join(',');

  // Dohledání případných karet pravidel pro aplikované kondice (aby byly klikatelné)
  const conditionCardMap = useLiveQuery(async () => {
    const map = new Map<string, string>();
    if (!effect || effect.conditions.length === 0) return map;
    const rules = await db.cards.where('type').equals('rule').toArray();
    for (const cond of effect.conditions) {
      const target = normalizeSearchText(cond);
      const match = rules.find(
        (r) =>
          normalizeSearchText(r.title) === target ||
          r.aliases.some((a) => normalizeSearchText(a) === target),
      );
      if (match) map.set(cond, match.id);
    }
    return map;
  }, [condKey]);

  if (!effect || (!hasCombatEffectContent(effect) && !extraRange)) return null;

  const displayRange = effect.reachOrRange?.trim() || extraRange?.trim();
  const attackBadge = effect.attack
    ? computeAttackBadge(effect.attack, statBlock)
    : null;
  const attackKindLabel = effect.attack
    ? ATTACK_KINDS.find((k) => k.value === effect.attack?.kind)?.label ??
      effect.attack.kind
    : null;
  const saveBadge = effect.save
    ? computeSaveBadge(effect.save, statBlock)
    : null;

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {attackKindLabel && (
        <span className="text-xs italic text-stone-500 dark:text-stone-400">
          ({attackKindLabel}
          {attackBadge?.usedAbility ? `, ${attackBadge.usedAbility}` : ''})
        </span>
      )}

      {attackBadge && (
        <span className="rounded-md bg-rose-100 px-2 py-0.5 text-xs font-bold text-rose-900 dark:bg-rose-900/50 dark:text-rose-200">
          {attackBadge.toHitText}
        </span>
      )}

      {displayRange && (
        <span className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700 dark:bg-stone-800 dark:text-stone-300">
          {displayRange}
        </span>
      )}

      {effect.areaOfEffect && (
        <span className="rounded-md bg-sky-100 px-2 py-0.5 text-xs font-semibold text-sky-900 dark:bg-sky-900/40 dark:text-sky-200">
          {effect.areaOfEffect}
        </span>
      )}

      {saveBadge && (
        <span className="rounded-md bg-orange-100 px-2 py-0.5 text-xs font-bold text-orange-900 dark:bg-orange-900/50 dark:text-orange-200">
          {saveBadge.dcText} ({saveBadge.suffix})
        </span>
      )}

      {effect.damageOrHeal.map((row, idx) => {
        const computed = computeDamageOrHealRow(row, effect, statBlock);
        return (
          <span
            key={idx}
            className={`rounded-md px-2 py-0.5 text-xs font-bold ${
              computed.isHeal
                ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-200'
                : 'bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-200'
            }`}
          >
            {computed.triggerLabel ? `${computed.triggerLabel}: ` : ''}
            {computed.isHeal ? `Heal ${computed.formula}` : computed.formula}
          </span>
        );
      })}

      {effect.conditions.map((cond) => (
        <ConditionChip
          key={cond}
          condition={cond}
          conditionCardId={conditionCardMap?.get(cond)}
          onCardLinkClick={onCardLinkClick}
        />
      ))}
    </div>
  );
}

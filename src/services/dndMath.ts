import type {
  AbilityScoreKey,
  AttackAbility,
  CombatAttackBlock,
  CombatEffect,
  CombatSaveBlock,
  DamageOrHealEntry,
  StatBlockData,
} from '../types/models';

export function getAbilityModifier(score: number): number {
  return Math.floor((score - 10) / 2);
}

export function formatSigned(value: number): string {
  return value >= 0 ? `+${value}` : `${value}`;
}

export function formatDamageModifier(mod: number): string {
  if (mod === 0) return '';
  return mod > 0 ? ` + ${mod}` : ` - ${Math.abs(mod)}`;
}

/**
 * Výpočet Proficiency Bonus z D&D 5e Challenge Rating (CR 0–30).
 */
export function getProficiencyBonusFromCr(cr: string): number {
  const trimmed = cr.trim();
  if (!trimmed) return 2;
  const fractionMatch = trimmed.match(/^(\d+)\s*\/\s*(\d+)/);
  let numeric = 0;
  if (fractionMatch) {
    const num = Number(fractionMatch[1]);
    const den = Number(fractionMatch[2]) || 1;
    numeric = num / den;
  } else {
    const numMatch = trimmed.match(/^\d+(\.\d+)?/);
    numeric = numMatch ? Number(numMatch[0]) : 0;
  }

  if (numeric <= 4) return 2;
  if (numeric <= 8) return 3;
  if (numeric <= 12) return 4;
  if (numeric <= 16) return 5;
  if (numeric <= 20) return 6;
  if (numeric <= 24) return 7;
  if (numeric <= 28) return 8;
  return 9;
}

export function getEffectiveProficiencyBonus(sb: StatBlockData): number {
  if (
    typeof sb.proficiencyBonus === 'number' &&
    !Number.isNaN(sb.proficiencyBonus)
  ) {
    return sb.proficiencyBonus;
  }
  return getProficiencyBonusFromCr(sb.cr);
}

export function resolveAttackAbility(
  ability: AttackAbility,
  sb: StatBlockData,
): { mod: number; key: AbilityScoreKey } {
  if (ability === 'finesse') {
    const strMod = getAbilityModifier(sb.abilities.str);
    const dexMod = getAbilityModifier(sb.abilities.dex);
    return dexMod >= strMod
      ? { mod: dexMod, key: 'dex' }
      : { mod: strMod, key: 'str' };
  }

  if (ability === 'spellcasting') {
    const key: AbilityScoreKey = sb.spellcastingAbility ?? 'int';
    return { mod: getAbilityModifier(sb.abilities[key]), key };
  }

  return { mod: getAbilityModifier(sb.abilities[ability]), key: ability };
}

export function computeSpellcastingStats(sb?: StatBlockData): {
  abilityLabel: string;
  dc: number;
  attackBonus: number;
} | null {
  if (!sb || !sb.spellcastingAbility) return null;
  const pb = getEffectiveProficiencyBonus(sb);
  const mod = getAbilityModifier(sb.abilities[sb.spellcastingAbility]);
  return {
    abilityLabel: sb.spellcastingAbility.toUpperCase(),
    dc: 8 + pb + mod,
    attackBonus: pb + mod,
  };
}

export function computeAttackBadge(
  attack: CombatAttackBlock,
  sb?: StatBlockData,
): { toHitText: string; usedAbility?: string } {
  if (attack.mode === 'fixed') {
    const val = attack.fixedToHit ?? 0;
    return { toHitText: `${formatSigned(val)} to hit` };
  }

  const magic = attack.magicBonus ?? 0;
  if (!sb) {
    const base =
      attack.ability === 'finesse'
        ? 'STR/DEX'
        : attack.ability === 'spellcasting'
          ? 'Spell'
          : attack.ability.toUpperCase();
    const magicPart = magic !== 0 ? ` ${formatSigned(magic)}` : '';
    return { toHitText: `${base} + PB${magicPart} to hit` };
  }

  const pb = getEffectiveProficiencyBonus(sb);
  const { mod, key } = resolveAttackAbility(attack.ability, sb);
  return {
    toHitText: `${formatSigned(mod + pb + magic)} to hit`,
    usedAbility: key.toUpperCase(),
  };
}

export function computeSaveBadge(
  save: CombatSaveBlock,
  sb?: StatBlockData,
): { dcText: string; suffix: string } {
  const target = save.targetSave.toUpperCase();
  const suffix = save.onSuccess === 'half' ? 'half dmg' : 'negates';

  if (save.dcMode === 'fixed') {
    const dc = save.fixedDc ?? 12;
    return { dcText: `DC ${dc} ${target} save`, suffix };
  }

  if (!sb) {
    const src =
      save.dcAbility === 'spellcasting'
        ? 'Spell'
        : save.dcAbility.toUpperCase();
    return { dcText: `DC (8 + PB + ${src}) ${target} save`, suffix };
  }

  const pb = getEffectiveProficiencyBonus(sb);
  const { mod } = resolveAttackAbility(save.dcAbility, sb);
  return { dcText: `DC ${8 + pb + mod} ${target} save`, suffix };
}

export function computeDamageOrHealRow(
  entry: DamageOrHealEntry,
  effect: CombatEffect,
  sb?: StatBlockData,
): { formula: string; isHeal: boolean; triggerLabel?: string } {
  const isHeal = entry.type === 'healing';
  const dice = entry.dice.trim();

  let modPart = '';
  const magic =
    effect.attack?.mode === 'auto' && !isHeal && entry.trigger !== 'on-failed-save'
      ? effect.attack.magicBonus ?? 0
      : 0;

  if (entry.addAbilityMod) {
    const sourceAbility: AttackAbility =
      entry.abilityOverride ?? effect.attack?.ability ?? 'spellcasting';
    if (sb) {
      const { mod } = resolveAttackAbility(sourceAbility, sb);
      modPart = formatDamageModifier(mod + magic);
    } else {
      const label =
        sourceAbility === 'finesse'
          ? 'STR/DEX'
          : sourceAbility === 'spellcasting'
            ? 'MOD'
            : sourceAbility.toUpperCase();
      const magicPart = magic !== 0 ? formatDamageModifier(magic) : '';
      modPart = ` + ${label}${magicPart}`;
    }
  } else if (magic !== 0) {
    modPart = formatDamageModifier(magic);
  }

  const typeLabel = isHeal ? 'HP' : entry.type;
  const formula = `${dice}${modPart} ${typeLabel}`.trim();

  const triggerLabel =
    entry.trigger === 'on-failed-save'
      ? 'failed save'
      : entry.trigger === 'versatile-2h'
        ? '2H'
        : undefined;

  return { formula, isHeal, triggerLabel };
}

export function hasCombatEffectContent(effect?: CombatEffect): boolean {
  if (!effect) return false;
  return Boolean(
    effect.reachOrRange?.trim() ||
      effect.areaOfEffect?.trim() ||
      effect.attack ||
      effect.save ||
      effect.damageOrHeal.length > 0 ||
      effect.conditions.length > 0,
  );
}

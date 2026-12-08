import type {
  AbilityAttackSpec,
  AbilitySaveSpec,
  AbilityScoreKey,
  AttackAbility,
  StatBlockData,
  WeaponProfile,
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
  if (typeof sb.proficiencyBonus === 'number' && !Number.isNaN(sb.proficiencyBonus)) {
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

export interface ComputedAttackDisplay {
  toHitLabel: string | null;
  damageLabel: string | null;
  versatileLabel?: string;
  usedAbilityLabel?: string;
}

export function computeWeaponAttack(
  weapon: WeaponProfile,
  sb?: StatBlockData,
): ComputedAttackDisplay {
  const magic = weapon.magicBonus ?? 0;
  const addMod = weapon.addAbilityModToDamage !== false;

  if (!sb) {
    const bonusStr = magic !== 0 ? formatDamageModifier(magic) : '';
    const extra = weapon.extraDamage ? ` ${weapon.extraDamage}` : '';
    return {
      toHitLabel: magic !== 0 ? `${formatSigned(magic)} (magic)` : null,
      damageLabel: weapon.damageDice
        ? `${weapon.damageDice}${bonusStr} ${weapon.damageType}${extra}`.trim()
        : null,
      versatileLabel: weapon.versatileDice
        ? `${weapon.versatileDice}${bonusStr} ${weapon.damageType}`
        : undefined,
    };
  }

  const pb = getEffectiveProficiencyBonus(sb);
  const { mod, key } = resolveAttackAbility(weapon.ability, sb);
  const toHit = mod + pb + magic;
  const dmgMod = (addMod ? mod : 0) + magic;
  const extra = weapon.extraDamage ? ` ${weapon.extraDamage}` : '';

  return {
    toHitLabel: `${formatSigned(toHit)} to hit`,
    damageLabel: weapon.damageDice
      ? `${weapon.damageDice}${formatDamageModifier(dmgMod)} ${weapon.damageType}${extra}`.trim()
      : null,
    versatileLabel: weapon.versatileDice
      ? `${weapon.versatileDice}${formatDamageModifier(dmgMod)} ${weapon.damageType}`
      : undefined,
    usedAbilityLabel: key.toUpperCase(),
  };
}

export function computeAbilityAttack(
  attack: AbilityAttackSpec,
  sb?: StatBlockData,
): ComputedAttackDisplay {
  const bonus = attack.bonus ?? 0;
  const isSpell =
    attack.kind === 'melee-spell' || attack.kind === 'ranged-spell';
  const addMod =
    attack.addAbilityModToDamage !== undefined
      ? attack.addAbilityModToDamage
      : !isSpell;
  const extra = attack.extraDamage ? ` ${attack.extraDamage}` : '';

  if (!sb) {
    return {
      toHitLabel:
        typeof attack.fixedToHit === 'number'
          ? `${formatSigned(attack.fixedToHit)} to hit`
          : null,
      damageLabel: attack.damageDice
        ? `${attack.damageDice}${bonus ? formatDamageModifier(bonus) : ''} ${attack.damageType}${extra}`.trim()
        : null,
    };
  }

  const pb = getEffectiveProficiencyBonus(sb);
  const { mod, key } = resolveAttackAbility(attack.ability, sb);
  const toHit =
    typeof attack.fixedToHit === 'number'
      ? attack.fixedToHit
      : mod + pb + bonus;
  const dmgMod = (addMod ? mod : 0) + bonus;

  return {
    toHitLabel: `${formatSigned(toHit)} to hit`,
    damageLabel: attack.damageDice
      ? `${attack.damageDice}${formatDamageModifier(dmgMod)} ${attack.damageType}${extra}`.trim()
      : null,
    usedAbilityLabel: key.toUpperCase(),
  };
}

export function computeAbilitySave(
  save: AbilitySaveSpec,
  sb?: StatBlockData,
): { dcLabel: string; damageLabel: string | null } {
  let dcValue: number | null = null;

  if (typeof save.fixedDc === 'number') {
    dcValue = save.fixedDc;
  } else if (sb) {
    const pb = getEffectiveProficiencyBonus(sb);
    const { mod } = resolveAttackAbility(save.dcAbility, sb);
    dcValue = 8 + pb + mod;
  }

  const target = save.targetSave.toUpperCase();
  const dcLabel =
    dcValue !== null
      ? `DC ${dcValue} ${target} save`
      : `DC (8 + PB + ${save.dcAbility.toUpperCase()}) ${target} save`;

  const damageLabel = save.damageDice
    ? `${save.damageDice} ${save.damageType ?? ''}${save.halfOnSuccess ? ' (half on save)' : ''}`.trim()
    : null;

  return { dcLabel, damageLabel };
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

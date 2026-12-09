import { Heart, Plus, ShieldAlert, Swords, Trash2, Zap } from 'lucide-react';
import type {
  AbilityScoreKey,
  AttackAbility,
  AttackKind,
  CombatAttackBlock,
  CombatEffect,
  CombatSaveBlock,
  ConditionName,
  DamageOrHealEntry,
  DamageOrHealTrigger,
} from '../../types/models';
import {
  ABILITY_SCORES,
  ATTACK_ABILITY_OPTIONS,
  ATTACK_KINDS,
  DAMAGE_AND_HEAL_TYPES,
  DAMAGE_TRIGGERS,
  DND_CONDITIONS,
  createDefaultAttackBlock,
  createDefaultSaveBlock,
} from './cardMeta';

const INPUT_CLASS =
  'w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-stone-700 dark:bg-stone-950';

const LABEL_CLASS =
  'mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-400';

interface CombatEffectEditorProps {
  effect: CombatEffect;
  onChange: (next: CombatEffect) => void;
  preset: 'item' | 'spell' | 'ability';
  /** U Spellu už je Range nahoře v metadatech, tak ho tu neduplikujeme */
  hideReachOrRange?: boolean;
}

export function CombatEffectEditor({
  effect,
  onChange,
  preset,
  hideReachOrRange = false,
}: CombatEffectEditorProps) {
  const update = (patch: Partial<CombatEffect>) =>
    onChange({ ...effect, ...patch });

  const toggleAttack = (enabled: boolean) => {
    if (enabled) {
      update({
        attack:
          effect.attack ??
          createDefaultAttackBlock(preset === 'spell' ? 'spell' : 'weapon'),
      });
    } else {
      const next = { ...effect };
      delete next.attack;
      onChange(next);
    }
  };

  const updateAttack = (patch: Partial<CombatAttackBlock>) => {
    if (!effect.attack) return;
    update({ attack: { ...effect.attack, ...patch } });
  };

  const toggleSave = (enabled: boolean) => {
    if (enabled) {
      update({
        save:
          effect.save ??
          createDefaultSaveBlock(preset === 'spell' ? 'spell' : 'ability'),
      });
    } else {
      const next = { ...effect };
      delete next.save;
      onChange(next);
    }
  };

  const updateSave = (patch: Partial<CombatSaveBlock>) => {
    if (!effect.save) return;
    update({ save: { ...effect.save, ...patch } });
  };

  const addDamageRow = () => {
    const defaultTrigger: DamageOrHealTrigger =
      effect.attack && !effect.save
        ? 'on-hit'
        : !effect.attack && effect.save
          ? 'on-failed-save'
          : effect.attack && effect.save && effect.damageOrHeal.length > 0
            ? 'on-failed-save'
            : effect.attack
              ? 'on-hit'
              : 'always';

    const defaultAddMod =
      Boolean(effect.attack) &&
      preset !== 'spell' &&
      defaultTrigger !== 'on-failed-save';

    update({
      damageOrHeal: [
        ...effect.damageOrHeal,
        {
          dice: preset === 'spell' ? '3d6' : '1d8',
          type: preset === 'spell' ? 'fire' : 'slashing',
          addAbilityMod: defaultAddMod,
          trigger: defaultTrigger,
        },
      ],
    });
  };

  const addHealRow = () => {
    update({
      damageOrHeal: [
        ...effect.damageOrHeal,
        {
          dice: preset === 'spell' ? '1d8' : '2d4 + 2',
          type: 'healing',
          addAbilityMod: preset === 'spell',
          abilityOverride: preset === 'spell' ? 'spellcasting' : undefined,
          trigger: 'always',
        },
      ],
    });
  };

  const updateDamageRow = (idx: number, patch: Partial<DamageOrHealEntry>) => {
    update({
      damageOrHeal: effect.damageOrHeal.map((row, i) =>
        i === idx ? { ...row, ...patch } : row,
      ),
    });
  };

  const removeDamageRow = (idx: number) => {
    update({
      damageOrHeal: effect.damageOrHeal.filter((_, i) => i !== idx),
    });
  };

  const toggleCondition = (cond: ConditionName) => {
    const exists = effect.conditions.includes(cond);
    update({
      conditions: exists
        ? effect.conditions.filter((c) => c !== cond)
        : [...effect.conditions, cond],
    });
  };

  return (
    <div className="space-y-4">
      {/* 1. Dosah & Oblast (vždy volitelné a nezávislé) */}
      <div
        className={`grid grid-cols-1 gap-3 ${
          hideReachOrRange ? 'sm:grid-cols-1' : 'sm:grid-cols-2'
        }`}
      >
        {!hideReachOrRange && (
          <div>
            <label className={LABEL_CLASS}>Dosah (Reach / Range)</label>
            <input
              type="text"
              value={effect.reachOrRange ?? ''}
              onChange={(e) => update({ reachOrRange: e.target.value })}
              placeholder="5 ft., 80/320 ft., 120 ft., Self…"
              className={INPUT_CLASS}
            />
          </div>
        )}
        <div>
          <label className={LABEL_CLASS}>
            Oblast účinku (Area / AoE){' '}
            <span className="font-normal text-stone-400">(volitelné)</span>
          </label>
          <input
            type="text"
            value={effect.areaOfEffect ?? ''}
            onChange={(e) => update({ areaOfEffect: e.target.value })}
            placeholder="20 ft. sphere, 60 ft. cone, 30 ft. line…"
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {/* 2. Hod na útok (To Hit) */}
      <div className="rounded-xl border border-stone-200 p-3.5 dark:border-stone-800">
        <label className="flex cursor-pointer items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Swords className="h-4 w-4 text-rose-600 dark:text-rose-400" />
            <div>
              <div className="text-sm font-bold">Hod na útok (To Hit)</div>
              <div className="text-xs text-stone-500 dark:text-stone-400">
                Zapni, pokud se při použití hází d20 na zásah (meč, drápy, Fire
                Bolt…).
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={Boolean(effect.attack)}
            onChange={(e) => toggleAttack(e.target.checked)}
            className="h-4 w-4 accent-rose-600"
          />
        </label>

        {effect.attack && (
          <div className="mt-3.5 space-y-3 border-t border-stone-200 pt-3.5 dark:border-stone-800">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLASS}>Typ útoku</label>
                <select
                  value={effect.attack.kind}
                  onChange={(e) =>
                    updateAttack({ kind: e.target.value as AttackKind })
                  }
                  className={INPUT_CLASS}
                >
                  {ATTACK_KINDS.map((k) => (
                    <option key={k.value} value={k.value}>
                      {k.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={LABEL_CLASS}>Jak určit To Hit</label>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1 dark:bg-stone-800">
                  {(
                    [
                      ['auto', 'Automaticky z postavy'],
                      ['fixed', 'Pevné číslo (+X)'],
                    ] as const
                  ).map(([mode, label]) => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => updateAttack({ mode })}
                      className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                        effect.attack?.mode === mode
                          ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-700 dark:text-stone-100'
                          : 'text-stone-600 hover:text-stone-900 dark:text-stone-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {effect.attack.mode === 'auto' ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className={LABEL_CLASS}>
                    Použitý atribut (To Hit = mod + PB)
                  </label>
                  <select
                    value={effect.attack.ability}
                    onChange={(e) =>
                      updateAttack({ ability: e.target.value as AttackAbility })
                    }
                    className={INPUT_CLASS}
                  >
                    {ATTACK_ABILITY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className={LABEL_CLASS}>
                    Magický bonus (jen např. pro zbraň +1 / +2 / +3)
                  </label>
                  <select
                    value={effect.attack.magicBonus ?? 0}
                    onChange={(e) =>
                      updateAttack({ magicBonus: Number(e.target.value) })
                    }
                    className={INPUT_CLASS}
                  >
                    <option value={0}>+0 (žádný)</option>
                    <option value={1}>+1</option>
                    <option value={2}>+2</option>
                    <option value={3}>+3</option>
                  </select>
                </div>
              </div>
            ) : (
              <div>
                <label className={LABEL_CLASS}>
                  Pevný To Hit bonus (např. 5 pro +5 to hit)
                </label>
                <input
                  type="number"
                  value={effect.attack.fixedToHit ?? 5}
                  onChange={(e) =>
                    updateAttack({ fixedToHit: Number(e.target.value) || 0 })
                  }
                  className={INPUT_CLASS}
                />
              </div>
            )}
          </div>
        )}
      </div>

      {/* 3. Záchranný hod (Saving Throw) — plně kombinovatelný s útokem! */}
      <div className="rounded-xl border border-stone-200 p-3.5 dark:border-stone-800">
        <label className="flex cursor-pointer items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-orange-600 dark:text-orange-400" />
            <div>
              <div className="text-sm font-bold">
                Záchranný hod (Saving Throw)
              </div>
              <div className="text-xs text-stone-500 dark:text-stone-400">
                Lze zapnout samostatně (Fireball, Fear) i společně s útokem
                (jedovaté kousnutí, sražení k zemi).
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={Boolean(effect.save)}
            onChange={(e) => toggleSave(e.target.checked)}
            className="h-4 w-4 accent-orange-600"
          />
        </label>

        {effect.save && (
          <div className="mt-3.5 space-y-3 border-t border-stone-200 pt-3.5 dark:border-stone-800">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLASS}>Cíl hází záchranu na</label>
                <select
                  value={effect.save.targetSave}
                  onChange={(e) =>
                    updateSave({
                      targetSave: e.target.value as AbilityScoreKey,
                    })
                  }
                  className={INPUT_CLASS}
                >
                  {ABILITY_SCORES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label} Save
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className={LABEL_CLASS}>Při úspěšném savu</label>
                <select
                  value={effect.save.onSuccess}
                  onChange={(e) =>
                    updateSave({
                      onSuccess: e.target.value as 'half' | 'none',
                    })
                  }
                  className={INPUT_CLASS}
                >
                  <option value="half">Polovina damage (Half damage)</option>
                  <option value="none">Žádný efekt (Negates)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLASS}>Jak určit DC</label>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-stone-100 p-1 dark:bg-stone-800">
                  {(
                    [
                      ['auto', 'Auto (8 + PB + mod)'],
                      ['fixed', 'Pevné DC'],
                    ] as const
                  ).map(([dcMode, label]) => (
                    <button
                      key={dcMode}
                      type="button"
                      onClick={() => updateSave({ dcMode })}
                      className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                        effect.save?.dcMode === dcMode
                          ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-700 dark:text-stone-100'
                          : 'text-stone-600 hover:text-stone-900 dark:text-stone-400'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {effect.save.dcMode === 'auto' ? (
                <div>
                  <label className={LABEL_CLASS}>Atribut pro výpočet DC</label>
                  <select
                    value={effect.save.dcAbility}
                    onChange={(e) =>
                      updateSave({ dcAbility: e.target.value as AttackAbility })
                    }
                    className={INPUT_CLASS}
                  >
                    {ATTACK_ABILITY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label className={LABEL_CLASS}>Pevné DC (např. 15)</label>
                  <input
                    type="number"
                    min={1}
                    max={35}
                    value={effect.save.fixedDc ?? 13}
                    onChange={(e) =>
                      updateSave({ fixedDc: Number(e.target.value) || 10 })
                    }
                    className={INPUT_CLASS}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* 4. Damage & Healing (0..N řádků) */}
      <div className="space-y-3 rounded-xl border border-stone-200 p-3.5 dark:border-stone-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Zap className="h-4 w-4 text-amber-600 dark:text-amber-400" />
            <div>
              <div className="text-sm font-bold">
                Damage &amp; Healing ({effect.damageOrHeal.length})
              </div>
              <div className="text-xs text-stone-500 dark:text-stone-400">
                Můžeš přidat i více řádků (např. 1d8 piercing + 2d8 poison při
                failed save, nebo 2H Versatile).
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={addDamageRow}
              className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-200 dark:bg-amber-900/40 dark:text-amber-200"
            >
              <Plus className="h-3.5 w-3.5" /> Damage
            </button>
            <button
              type="button"
              onClick={addHealRow}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-100 px-2.5 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-200 dark:bg-emerald-900/40 dark:text-emerald-200"
            >
              <Heart className="h-3.5 w-3.5" /> Healing
            </button>
          </div>
        </div>

        {effect.damageOrHeal.length > 0 && (
          <div className="space-y-2.5">
            {effect.damageOrHeal.map((row, idx) => (
              <div
                key={idx}
                className="space-y-2 rounded-xl bg-stone-50 p-3 dark:bg-stone-800/50"
              >
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
                  <div className="sm:col-span-3">
                    <label className={LABEL_CLASS}>Kostky</label>
                    <input
                      type="text"
                      value={row.dice}
                      onChange={(e) =>
                        updateDamageRow(idx, { dice: e.target.value })
                      }
                      placeholder="1d8 / 8d6 / 2d4 + 2"
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className={LABEL_CLASS}>Typ</label>
                    <select
                      value={row.type}
                      onChange={(e) =>
                        updateDamageRow(idx, { type: e.target.value })
                      }
                      className={INPUT_CLASS}
                    >
                      {DAMAGE_AND_HEAL_TYPES.map((dt) => (
                        <option key={dt} value={dt}>
                          {dt === 'healing' ? 'Healing (HP)' : dt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="sm:col-span-5">
                    <label className={LABEL_CLASS}>Kdy se aplikuje</label>
                    <select
                      value={row.trigger ?? 'always'}
                      onChange={(e) =>
                        updateDamageRow(idx, {
                          trigger: e.target.value as DamageOrHealTrigger,
                        })
                      }
                      className={INPUT_CLASS}
                    >
                      {DAMAGE_TRIGGERS.map((tr) => (
                        <option key={tr.value} value={tr.value}>
                          {tr.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-end justify-end sm:col-span-1">
                    <button
                      type="button"
                      onClick={() => removeDamageRow(idx)}
                      title="Odebrat řádek"
                      className="flex h-9 w-9 items-center justify-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 pt-0.5">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-stone-700 dark:text-stone-300">
                    <input
                      type="checkbox"
                      checked={Boolean(row.addAbilityMod)}
                      onChange={(e) =>
                        updateDamageRow(idx, {
                          addAbilityMod: e.target.checked,
                        })
                      }
                      className="h-4 w-4 accent-amber-600"
                    />
                    <span>Přičíst modifikátor atributu postavy</span>
                  </label>

                  {row.addAbilityMod && !effect.attack && (
                    <select
                      value={row.abilityOverride ?? 'spellcasting'}
                      onChange={(e) =>
                        updateDamageRow(idx, {
                          abilityOverride: e.target.value as AttackAbility,
                        })
                      }
                      className="rounded-lg border border-stone-300 bg-white px-2 py-1 text-xs outline-none dark:border-stone-700 dark:bg-stone-950"
                    >
                      {ATTACK_ABILITY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          Atribut: {opt.label}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 5. Aplikované kondice (15 D&D 5e Conditions) */}
      <div className="space-y-2.5 rounded-xl border border-stone-200 p-3.5 dark:border-stone-800">
        <div>
          <div className="text-sm font-bold">
            Aplikované kondice ({effect.conditions.length})
          </div>
          <div className="text-xs text-stone-500 dark:text-stone-400">
            Kliknutím vyber stavy, které efekt uděluje (Frightened, Prone,
            Poisoned…). Na kartě půjdou rozkliknout na pravidlo kondice.
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {DND_CONDITIONS.map((cond) => {
            const active = effect.conditions.includes(cond);
            return (
              <button
                key={cond}
                type="button"
                onClick={() => toggleCondition(cond)}
                className={`rounded-full px-2.5 py-1 text-xs font-semibold transition ${
                  active
                    ? 'bg-fuchsia-600 text-white shadow-xs'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-300 dark:hover:bg-stone-700'
                }`}
              >
                {cond}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

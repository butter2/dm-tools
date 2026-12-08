import { useLiveQuery } from 'dexie-react-hooks';
import { Copy, Plus, Swords, Trash2 } from 'lucide-react';
import { db } from '../../db/database';
import { getEffectiveProficiencyBonus } from '../../services/dndMath';
import type {
  AbilityAttackSpec,
  AbilityData,
  AbilityMechanicKind,
  AbilitySaveSpec,
  AbilityScoreKey,
  ActionSlot,
  AttackAbility,
  Card,
  CardType,
  CreatureData,
  ItemData,
  LocationData,
  NoteData,
  RuleData,
  SpellData,
  StatBlockData,
  StatBlockMode,
  WeaponProfile,
} from '../../types/models';
import {
  ABILITY_SCORES,
  ACTION_SLOTS,
  ATTACK_ABILITY_OPTIONS,
  ATTACK_KINDS,
  CREATURE_SIZES,
  DAMAGE_TYPES,
  ITEM_RARITIES,
  RULE_CATEGORIES,
  SPELL_SCHOOLS,
  createDefaultAbilityAttack,
  createDefaultAbilitySave,
  createDefaultRoleplay,
  createDefaultStatBlock,
  createDefaultWeaponProfile,
  formatAbilityModifier,
  hasRoleplayContent,
} from './cardMeta';
import { CardLinkPicker } from './CardLinkPicker';

const INPUT_CLASS =
  'w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-stone-700 dark:bg-stone-950';

const LABEL_CLASS =
  'mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-400';

function StatBlockEditorFields({
  data,
  onChange,
}: {
  data: StatBlockData;
  onChange: (next: StatBlockData) => void;
}) {
  const update = (patch: Partial<StatBlockData>) =>
    onChange({ ...data, ...patch });

  const setAbility = (key: AbilityScoreKey, raw: string) => {
    const num = Math.max(1, Math.min(30, Number(raw) || 10));
    update({ abilities: { ...data.abilities, [key]: num } });
  };

  const effectivePb = getEffectiveProficiencyBonus(data);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={LABEL_CLASS}>Size</label>
          <select
            value={data.size}
            onChange={(e) => update({ size: e.target.value })}
            className={INPUT_CLASS}
          >
            {CREATURE_SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={LABEL_CLASS}>Creature Type</label>
          <input
            type="text"
            value={data.creatureType}
            onChange={(e) => update({ creatureType: e.target.value })}
            placeholder="Humanoid (goblinoid)"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Alignment</label>
          <input
            type="text"
            value={data.alignment ?? ''}
            onChange={(e) => update({ alignment: e.target.value })}
            placeholder="neutral evil"
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={LABEL_CLASS}>Armor Class (AC)</label>
          <input
            type="text"
            value={data.ac}
            onChange={(e) => update({ ac: e.target.value })}
            placeholder="15 (Leather Armor, Shield)"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Hit Points (HP)</label>
          <input
            type="text"
            value={data.hp}
            onChange={(e) => {
              const hp = e.target.value;
              const match = hp.match(/\d+/);
              update({
                hp,
                maxHpNumeric: match ? Number(match[0]) : data.maxHpNumeric,
              });
            }}
            placeholder="7 (2d6)"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Speed</label>
          <input
            type="text"
            value={data.speed}
            onChange={(e) => update({ speed: e.target.value })}
            placeholder="30 ft."
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {/* CR, Proficiency Bonus, Spellcasting Ability */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={LABEL_CLASS}>Challenge (CR)</label>
          <input
            type="text"
            value={data.cr}
            onChange={(e) => update({ cr: e.target.value })}
            placeholder="1/4 (50 XP)"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>
            Proficiency Bonus{' '}
            <span className="font-normal text-stone-400">
              (auto: +{effectivePb})
            </span>
          </label>
          <input
            type="number"
            min={1}
            max={12}
            value={data.proficiencyBonus ?? ''}
            onChange={(e) =>
              update({
                proficiencyBonus: e.target.value
                  ? Number(e.target.value)
                  : undefined,
              })
            }
            placeholder={`Automaticky (+${effectivePb})`}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Spellcasting Ability</label>
          <select
            value={data.spellcastingAbility ?? ''}
            onChange={(e) =>
              update({
                spellcastingAbility:
                  (e.target.value as 'int' | 'wis' | 'cha') || undefined,
              })
            }
            className={INPUT_CLASS}
          >
            <option value="">— Nepoužívá kouzla —</option>
            <option value="int">INT (Wizard, Artificer…)</option>
            <option value="wis">WIS (Cleric, Druid, Ranger…)</option>
            <option value="cha">CHA (Sorcerer, Warlock, Bard…)</option>
          </select>
        </div>
      </div>

      {/* 6 Abilities */}
      <div>
        <span className={LABEL_CLASS}>
          Ability Scores (automaticky přepočítávají připojené zbraně, schopnosti i
          kouzla)
        </span>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {ABILITY_SCORES.map(({ value: key, label }) => (
            <div
              key={key}
              className="rounded-xl border border-stone-200 bg-stone-50/70 p-2 text-center dark:border-stone-800 dark:bg-stone-800/40"
            >
              <label className="block text-[11px] font-bold uppercase text-stone-500">
                {label}
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={data.abilities[key]}
                onChange={(e) => setAbility(key, e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-2 py-1 text-center text-sm font-bold outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-950"
              />
              <div className="mt-0.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
                {formatAbilityModifier(data.abilities[key])}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={LABEL_CLASS}>Saving Throws</label>
          <input
            type="text"
            value={data.savingThrows ?? ''}
            onChange={(e) => update({ savingThrows: e.target.value })}
            placeholder="DEX +4, WIS +2"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Skills</label>
          <input
            type="text"
            value={data.skills ?? ''}
            onChange={(e) => update({ skills: e.target.value })}
            placeholder="Stealth +6"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Senses</label>
          <input
            type="text"
            value={data.senses ?? ''}
            onChange={(e) => update({ senses: e.target.value })}
            placeholder="Darkvision 60 ft., passive Perception 9"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Languages</label>
          <input
            type="text"
            value={data.languages ?? ''}
            onChange={(e) => update({ languages: e.target.value })}
            placeholder="Common, Goblin"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Damage Resistances</label>
          <input
            type="text"
            value={data.resistances ?? ''}
            onChange={(e) => update({ resistances: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Damage Immunities</label>
          <input
            type="text"
            value={data.immunities ?? ''}
            onChange={(e) => update({ immunities: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Damage Vulnerabilities</label>
          <input
            type="text"
            value={data.vulnerabilities ?? ''}
            onChange={(e) => update({ vulnerabilities: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Condition Immunities</label>
          <input
            type="text"
            value={data.conditionImmunities ?? ''}
            onChange={(e) => update({ conditionImmunities: e.target.value })}
            className={INPUT_CLASS}
          />
        </div>
      </div>
    </div>
  );
}

function CreatureFormFields({
  data,
  onChange,
  currentCardId,
}: {
  data: CreatureData;
  onChange: (next: CreatureData) => void;
  currentCardId?: string;
}) {
  const roleplayEnabled = data.roleplay !== undefined;

  const templateCard = useLiveQuery(
    () =>
      data.statBlockMode === 'template' && data.statBlockTemplateId
        ? db.cards.get(data.statBlockTemplateId)
        : undefined,
    [data.statBlockMode, data.statBlockTemplateId],
  );

  const toggleRoleplay = (enabled: boolean) => {
    if (enabled) {
      onChange({ ...data, roleplay: data.roleplay ?? createDefaultRoleplay() });
    } else {
      if (
        hasRoleplayContent(data.roleplay) &&
        !window.confirm('Vypnutí sekce smaže vyplněný roleplay popis. Pokračovat?')
      ) {
        return;
      }
      const next = { ...data };
      delete next.roleplay;
      onChange(next);
    }
  };

  const setStatBlockMode = (mode: StatBlockMode) => {
    if (mode === 'inline') {
      onChange({
        ...data,
        statBlockMode: 'inline',
        statBlock: data.statBlock ?? createDefaultStatBlock(),
      });
    } else {
      onChange({ ...data, statBlockMode: mode });
    }
  };

  const convertTemplateToInline = () => {
    if (
      templateCard &&
      templateCard.type === 'creature' &&
      templateCard.data.statBlock
    ) {
      const mergeIds = (a?: string[], b?: string[]) =>
        Array.from(new Set([...(a ?? []), ...(b ?? [])]));

      onChange({
        ...data,
        statBlockMode: 'inline',
        statBlock: structuredClone(templateCard.data.statBlock),
        statBlockTemplateId: undefined,
        itemCardIds: mergeIds(templateCard.data.itemCardIds, data.itemCardIds),
        abilityCardIds: mergeIds(
          templateCard.data.abilityCardIds,
          data.abilityCardIds,
        ),
        spellCardIds: mergeIds(templateCard.data.spellCardIds, data.spellCardIds),
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Volitelná sekce: Příběh & Roleplay */}
      <div className="space-y-4 rounded-2xl border border-stone-200 p-4 dark:border-stone-800">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold">Příběh &amp; Roleplay</h3>
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Role, rasa, vzhled, hlas, motivace a tajemství pro DM.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={roleplayEnabled}
              onChange={(e) => toggleRoleplay(e.target.checked)}
              className="h-4 w-4 accent-amber-600"
            />
            <span>Zahrnout</span>
          </label>
        </div>

        {roleplayEnabled && data.roleplay && (
          <div className="space-y-3 border-t border-stone-200 pt-4 dark:border-stone-800">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className={LABEL_CLASS}>Role / Povolání</label>
                <input
                  type="text"
                  value={data.roleplay.role ?? ''}
                  onChange={(e) =>
                    onChange({
                      ...data,
                      roleplay: { ...data.roleplay, role: e.target.value },
                    })
                  }
                  placeholder="Hostinský, Velitel stráží, Kultista…"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Rasa / Původ</label>
                <input
                  type="text"
                  value={data.roleplay.race ?? ''}
                  onChange={(e) =>
                    onChange({
                      ...data,
                      roleplay: { ...data.roleplay, race: e.target.value },
                    })
                  }
                  placeholder="Trpaslík, Člověk, Tiefling…"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>Vzhled, hlas &amp; manýrismus</label>
              <textarea
                rows={2}
                value={data.roleplay.appearance ?? ''}
                onChange={(e) =>
                  onChange({
                    ...data,
                    roleplay: { ...data.roleplay, appearance: e.target.value },
                  })
                }
                placeholder="Jizva přes obočí, mluví tiše a pomalu…"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className={LABEL_CLASS}>Motivace &amp; chování</label>
              <textarea
                rows={2}
                value={data.roleplay.motivation ?? ''}
                onChange={(e) =>
                  onChange({
                    ...data,
                    roleplay: { ...data.roleplay, motivation: e.target.value },
                  })
                }
                placeholder="Co chce, čeho se bojí…"
                className={INPUT_CLASS}
              />
            </div>

            <div>
              <label className={LABEL_CLASS}>Tajemství (jen pro DM)</label>
              <textarea
                rows={2}
                value={data.roleplay.secret ?? ''}
                onChange={(e) =>
                  onChange({
                    ...data,
                    roleplay: { ...data.roleplay, secret: e.target.value },
                  })
                }
                placeholder="Ve skutečnosti donáší cechu zlodějů…"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        )}
      </div>

      {/* 2. Volitelná sekce: Základní bojový Stat Block */}
      <div className="space-y-4 rounded-2xl border border-stone-200 p-4 dark:border-stone-800">
        <div>
          <h3 className="text-sm font-bold">Základní Stat Block (D&amp;D 5e)</h3>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Atributy, AC, HP a Proficiency Bonus. Útoky, akce a kouzla se samy
            složí a přepočítají z připojených karet níže.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-stone-100 p-1 dark:bg-stone-800">
          {(
            [
              ['none', 'Bez stat blocku'],
              ['inline', 'Vlastní statistiky'],
              ['template', 'Převzít šablonu'],
            ] as Array<[StatBlockMode, string]>
          ).map(([mode, label]) => (
            <button
              key={mode}
              type="button"
              onClick={() => setStatBlockMode(mode)}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                data.statBlockMode === mode
                  ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-700 dark:text-stone-100'
                  : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {data.statBlockMode === 'inline' && data.statBlock && (
          <div className="border-t border-stone-200 pt-4 dark:border-stone-800">
            <StatBlockEditorFields
              data={data.statBlock}
              onChange={(statBlock) => onChange({ ...data, statBlock })}
            />
          </div>
        )}

        {data.statBlockMode === 'template' && (
          <div className="space-y-3 border-t border-stone-200 pt-4 dark:border-stone-800">
            <CardLinkPicker
              label="Šablona postavy / tvora"
              targetType="creature"
              multiple={false}
              excludeCardId={currentCardId}
              filterFn={(c) =>
                c.type === 'creature' &&
                c.data.statBlockMode === 'inline' &&
                Boolean(c.data.statBlock)
              }
              selectedIds={
                data.statBlockTemplateId ? [data.statBlockTemplateId] : []
              }
              onChange={(ids) =>
                onChange({ ...data, statBlockTemplateId: ids[0] })
              }
              placeholder="Hledej např. Veteran, Guard, Bandit, Goblin…"
              emptyHint="Zatím není žádná jiná karta s vlastním stat blockem."
            />

            {templateCard &&
              templateCard.type === 'creature' &&
              templateCard.data.statBlock && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs dark:bg-stone-800/60">
                  <span className="text-stone-600 dark:text-stone-300">
                    Přebírá statistiky i výchozí karty šablony{' '}
                    <strong>{templateCard.title}</strong> (AC{' '}
                    {templateCard.data.statBlock.ac}, HP{' '}
                    {templateCard.data.statBlock.hp}, CR{' '}
                    {templateCard.data.statBlock.cr}). Cokoliv přidáš níže, se k
                    tomu přičte!
                  </span>
                  <button
                    type="button"
                    onClick={convertTemplateToInline}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 font-semibold text-white hover:bg-amber-700"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Zkopírovat šablonu k vlastní úpravě
                  </button>
                </div>
              )}
          </div>
        )}
      </div>

      {/* 3. Stavebnice připojených karet */}
      <div className="space-y-4 rounded-2xl border border-stone-200 p-4 dark:border-stone-800">
        <div>
          <h3 className="text-sm font-bold">
            Výbava, Schopnosti, Kouzla &amp; Lokace (připojené karty)
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Zbraně automaticky vygenerují útoky v <strong>Actions</strong>,
            schopnosti se roztřídí podle svého slotu (Trait / Action / Bonus
            Action / Reaction / Legendary) a vše se přepočítá ze stat blocku.
          </p>
        </div>

        <CardLinkPicker
          label="Itemy & Zbraně (zbraně automaticky přidají útok)"
          targetType="item"
          selectedIds={data.itemCardIds ?? []}
          onChange={(itemCardIds) => onChange({ ...data, itemCardIds })}
          placeholder="Připojit zbraň (Longsword, Dagger…) nebo vybavení…"
          emptyHint="Žádný item nenalezen. Založ ho v kartách."
        />

        <CardLinkPicker
          label="Schopnosti & Akce (Claws, Multiattack, Pack Tactics, Parry…)"
          targetType="ability"
          selectedIds={data.abilityCardIds ?? []}
          onChange={(abilityCardIds) => onChange({ ...data, abilityCardIds })}
          placeholder="Připojit schopnost, přirozený útok nebo reakci…"
          emptyHint="Žádná schopnost nenalezena. Založ kartu typu Schopnost / Akce."
        />

        <CardLinkPicker
          label="Spelly (sesílaná kouzla)"
          targetType="spell"
          selectedIds={data.spellCardIds ?? []}
          onChange={(spellCardIds) => onChange({ ...data, spellCardIds })}
          placeholder="Připojit kouzlo (Fireball, Shield, Misty Step…)"
          emptyHint="Žádný spell nenalezen."
        />

        <CardLinkPicker
          label="Lokace (kde se vyskytuje)"
          targetType="location"
          selectedIds={data.locationCardIds ?? []}
          onChange={(locationCardIds) => onChange({ ...data, locationCardIds })}
          placeholder="Připojit kartu lokace…"
          emptyHint="Žádná lokace nenalezena."
        />
      </div>
    </div>
  );
}

function AbilityFormFields({
  data,
  onChange,
}: {
  data: AbilityData;
  onChange: (next: AbilityData) => void;
}) {
  const setMechanic = (mechanic: AbilityMechanicKind) => {
    if (mechanic === 'attack') {
      onChange({
        ...data,
        mechanic: 'attack',
        attack: data.attack ?? createDefaultAbilityAttack(),
      });
    } else if (mechanic === 'save') {
      onChange({
        ...data,
        mechanic: 'save',
        save: data.save ?? createDefaultAbilitySave(),
      });
    } else {
      onChange({ ...data, mechanic: 'none' });
    }
  };

  const updateAttack = (patch: Partial<AbilityAttackSpec>) => {
    if (!data.attack) return;
    onChange({ ...data, attack: { ...data.attack, ...patch } });
  };

  const updateSave = (patch: Partial<AbilitySaveSpec>) => {
    if (!data.save) return;
    onChange({ ...data, save: { ...data.save, ...patch } });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={LABEL_CLASS}>Zařazení na kartě postavy (Slot)</label>
          <select
            value={data.slot}
            onChange={(e) =>
              onChange({ ...data, slot: e.target.value as ActionSlot })
            }
            className={INPUT_CLASS}
          >
            {ACTION_SLOTS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={LABEL_CLASS}>
            Omezení použití{' '}
            <span className="font-normal text-stone-400">(volitelné)</span>
          </label>
          <input
            type="text"
            value={data.usage ?? ''}
            onChange={(e) => onChange({ ...data, usage: e.target.value })}
            placeholder="Recharge 5–6, 3/Day, 1/Short Rest…"
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {/* Mechanika (automatický přepočet) */}
      <div className="space-y-4 rounded-2xl border border-stone-200 p-4 dark:border-stone-800">
        <div>
          <div className="text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400">
            Mechanika &amp; Automatický přepočet
          </div>
          <p className="text-xs text-stone-400">
            Čísla (To Hit, Damage, Save DC) se automaticky spočítají z atributů a
            Proficiency Bonusu každé postavy, které tuto kartu připojíš.
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-stone-100 p-1 dark:bg-stone-800">
          {(
            [
              ['none', 'Jen popis (Trait/Akce)'],
              ['attack', 'Útok (To Hit + Dmg)'],
              ['save', 'Save DC (+ Dmg)'],
            ] as Array<[AbilityMechanicKind, string]>
          ).map(([m, label]) => (
            <button
              key={m}
              type="button"
              onClick={() => setMechanic(m)}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                data.mechanic === m
                  ? 'bg-white text-stone-900 shadow-xs dark:bg-stone-700 dark:text-stone-100'
                  : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {data.mechanic === 'attack' && data.attack && (
          <div className="space-y-3 border-t border-stone-200 pt-3 dark:border-stone-800">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className={LABEL_CLASS}>Typ útoku</label>
                <select
                  value={data.attack.kind}
                  onChange={(e) =>
                    updateAttack({
                      kind: e.target.value as AbilityAttackSpec['kind'],
                    })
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
                <label className={LABEL_CLASS}>Atribut pro přepočet</label>
                <select
                  value={data.attack.ability}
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
                <label className={LABEL_CLASS}>Reach / Range</label>
                <input
                  type="text"
                  value={data.attack.reachOrRange}
                  onChange={(e) =>
                    updateAttack({ reachOrRange: e.target.value })
                  }
                  placeholder="5 ft. / 60 ft."
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className={LABEL_CLASS}>Damage Dice (základ)</label>
                <input
                  type="text"
                  value={data.attack.damageDice}
                  onChange={(e) => updateAttack({ damageDice: e.target.value })}
                  placeholder="2d6"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Damage Type</label>
                <select
                  value={data.attack.damageType}
                  onChange={(e) => updateAttack({ damageType: e.target.value })}
                  className={INPUT_CLASS}
                >
                  {DAMAGE_TYPES.map((dt) => (
                    <option key={dt} value={dt}>
                      {dt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_CLASS}>
                  Extra Damage <span className="font-normal text-stone-400">(volitelné)</span>
                </label>
                <input
                  type="text"
                  value={data.attack.extraDamage ?? ''}
                  onChange={(e) => updateAttack({ extraDamage: e.target.value })}
                  placeholder="+ 1d6 poison"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className={LABEL_CLASS}>Bonus (+0 / +1 / +2…)</label>
                <input
                  type="number"
                  value={data.attack.bonus ?? 0}
                  onChange={(e) =>
                    updateAttack({ bonus: Number(e.target.value) || 0 })
                  }
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>
                  Pevný To Hit override{' '}
                  <span className="font-normal text-stone-400">(prázdné = auto)</span>
                </label>
                <input
                  type="number"
                  value={data.attack.fixedToHit ?? ''}
                  onChange={(e) =>
                    updateAttack({
                      fixedToHit:
                        e.target.value !== '' ? Number(e.target.value) : undefined,
                    })
                  }
                  placeholder="Automaticky (mod + PB)"
                  className={INPUT_CLASS}
                />
              </div>
              <div className="flex items-end pb-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={data.attack.addAbilityModToDamage !== false}
                    onChange={(e) =>
                      updateAttack({ addAbilityModToDamage: e.target.checked })
                    }
                    className="h-4 w-4 accent-orange-600"
                  />
                  <span>Přičíst modifikátor atributu k damage</span>
                </label>
              </div>
            </div>
          </div>
        )}

        {data.mechanic === 'save' && data.save && (
          <div className="space-y-3 border-t border-stone-200 pt-3 dark:border-stone-800">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className={LABEL_CLASS}>Atribut pro výpočet DC</label>
                <select
                  value={data.save.dcAbility}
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
              <div>
                <label className={LABEL_CLASS}>Cíl hází záchranu na</label>
                <select
                  value={data.save.targetSave}
                  onChange={(e) =>
                    updateSave({ targetSave: e.target.value as AbilityScoreKey })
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
                <label className={LABEL_CLASS}>
                  Pevné DC override{' '}
                  <span className="font-normal text-stone-400">(prázdné = auto)</span>
                </label>
                <input
                  type="number"
                  value={data.save.fixedDc ?? ''}
                  onChange={(e) =>
                    updateSave({
                      fixedDc:
                        e.target.value !== '' ? Number(e.target.value) : undefined,
                    })
                  }
                  placeholder="Auto (8 + PB + mod)"
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className={LABEL_CLASS}>Damage Dice (volitelné)</label>
                <input
                  type="text"
                  value={data.save.damageDice ?? ''}
                  onChange={(e) => updateSave({ damageDice: e.target.value })}
                  placeholder="6d6"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Damage Type</label>
                <select
                  value={data.save.damageType ?? 'fire'}
                  onChange={(e) => updateSave({ damageType: e.target.value })}
                  className={INPUT_CLASS}
                >
                  {DAMAGE_TYPES.map((dt) => (
                    <option key={dt} value={dt}>
                      {dt}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={Boolean(data.save.halfOnSuccess)}
                    onChange={(e) =>
                      updateSave({ halfOnSuccess: e.target.checked })
                    }
                    className="h-4 w-4 accent-orange-600"
                  />
                  <span>Poloviční damage při úspěšném savu</span>
                </label>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function ItemFormFields({
  data,
  onChange,
}: {
  data: ItemData;
  onChange: (next: ItemData) => void;
}) {
  const update = (patch: Partial<ItemData>) => onChange({ ...data, ...patch });
  const isWeapon = Boolean(data.weapon);

  const toggleWeapon = (enabled: boolean) => {
    if (enabled) {
      update({
        weapon: data.weapon ?? createDefaultWeaponProfile(),
        category: data.category || 'Weapon',
      });
    } else {
      const next = { ...data };
      delete next.weapon;
      onChange(next);
    }
  };

  const updateWeapon = (patch: Partial<WeaponProfile>) => {
    if (!data.weapon) return;
    update({ weapon: { ...data.weapon, ...patch } });
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={LABEL_CLASS}>Kategorie</label>
          <input
            type="text"
            value={data.category ?? ''}
            onChange={(e) => update({ category: e.target.value })}
            placeholder="Weapon, Potion, Armor, Wondrous Item…"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Rarity</label>
          <select
            value={data.rarity ?? ''}
            onChange={(e) => update({ rarity: e.target.value })}
            className={INPUT_CLASS}
          >
            <option value="">— Běžný / Bez rarity —</option>
            {ITEM_RARITIES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
        <div className="flex items-end pb-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={Boolean(data.attunement)}
              onChange={(e) => update({ attunement: e.target.checked })}
              className="h-4 w-4 accent-amber-600"
            />
            <span>Requires Attunement</span>
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={LABEL_CLASS}>Cost</label>
          <input
            type="text"
            value={data.cost ?? ''}
            onChange={(e) => update({ cost: e.target.value })}
            placeholder="15 gp"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Weight</label>
          <input
            type="text"
            value={data.weight ?? ''}
            onChange={(e) => update({ weight: e.target.value })}
            placeholder="3 lb."
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Properties</label>
          <input
            type="text"
            value={data.properties ?? ''}
            onChange={(e) => update({ properties: e.target.value })}
            placeholder="Finesse, Light, Versatile"
            className={INPUT_CLASS}
          />
        </div>
      </div>

      {/* Volitelná bojová sekce: Zbraň */}
      <div className="space-y-4 rounded-2xl border border-amber-200/80 bg-amber-50/30 p-4 dark:border-amber-900/50 dark:bg-amber-950/15">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Swords className="h-4 w-4 text-amber-700 dark:text-amber-400" />
            <div>
              <h3 className="text-sm font-bold">Profil zbraně</h3>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                Když tento item připojíš k postavě, automaticky jí vygeneruje
                přepočítaný útok v <strong>Actions</strong>.
              </p>
            </div>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold">
            <input
              type="checkbox"
              checked={isWeapon}
              onChange={(e) => toggleWeapon(e.target.checked)}
              className="h-4 w-4 accent-amber-600"
            />
            <span>Je zbraň</span>
          </label>
        </div>

        {isWeapon && data.weapon && (
          <div className="space-y-3 border-t border-amber-200/60 pt-3 dark:border-amber-900/40">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className={LABEL_CLASS}>Typ útoku</label>
                <select
                  value={data.weapon.attackKind}
                  onChange={(e) =>
                    updateWeapon({
                      attackKind: e.target.value as WeaponProfile['attackKind'],
                    })
                  }
                  className={INPUT_CLASS}
                >
                  <option value="melee-weapon">Melee Weapon</option>
                  <option value="ranged-weapon">Ranged Weapon</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLASS}>Atribut</label>
                <select
                  value={data.weapon.ability}
                  onChange={(e) =>
                    updateWeapon({
                      ability: e.target.value as WeaponProfile['ability'],
                    })
                  }
                  className={INPUT_CLASS}
                >
                  <option value="str">STR</option>
                  <option value="dex">DEX</option>
                  <option value="finesse">Finesse (vyšší ze STR / DEX)</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLASS}>Reach / Range</label>
                <input
                  type="text"
                  value={data.weapon.reachOrRange}
                  onChange={(e) =>
                    updateWeapon({ reachOrRange: e.target.value })
                  }
                  placeholder="5 ft. / 80/320 ft."
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
              <div>
                <label className={LABEL_CLASS}>Damage Dice</label>
                <input
                  type="text"
                  value={data.weapon.damageDice}
                  onChange={(e) => updateWeapon({ damageDice: e.target.value })}
                  placeholder="1d8"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Damage Type</label>
                <select
                  value={data.weapon.damageType}
                  onChange={(e) => updateWeapon({ damageType: e.target.value })}
                  className={INPUT_CLASS}
                >
                  {DAMAGE_TYPES.map((dt) => (
                    <option key={dt} value={dt}>
                      {dt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={LABEL_CLASS}>Versatile (2H)</label>
                <input
                  type="text"
                  value={data.weapon.versatileDice ?? ''}
                  onChange={(e) =>
                    updateWeapon({ versatileDice: e.target.value })
                  }
                  placeholder="1d10"
                  className={INPUT_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Magic Bonus</label>
                <select
                  value={data.weapon.magicBonus ?? 0}
                  onChange={(e) =>
                    updateWeapon({ magicBonus: Number(e.target.value) })
                  }
                  className={INPUT_CLASS}
                >
                  <option value={0}>+0 (obyčejná)</option>
                  <option value={1}>+1</option>
                  <option value={2}>+2</option>
                  <option value={3}>+3</option>
                </select>
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>
                Extra Damage{' '}
                <span className="font-normal text-stone-400">
                  (volitelné, např. + 1d6 fire)
                </span>
              </label>
              <input
                type="text"
                value={data.weapon.extraDamage ?? ''}
                onChange={(e) => updateWeapon({ extraDamage: e.target.value })}
                placeholder="+ 1d6 fire"
                className={INPUT_CLASS}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function SpellFormFields({
  data,
  onChange,
}: {
  data: SpellData;
  onChange: (next: SpellData) => void;
}) {
  const update = (patch: Partial<SpellData>) => onChange({ ...data, ...patch });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className={LABEL_CLASS}>Level (0 = Cantrip)</label>
          <select
            value={data.level}
            onChange={(e) => update({ level: Number(e.target.value) })}
            className={INPUT_CLASS}
          >
            <option value={0}>0 — Cantrip</option>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((lvl) => (
              <option key={lvl} value={lvl}>
                Level {lvl}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={LABEL_CLASS}>School</label>
          <select
            value={data.school}
            onChange={(e) => update({ school: e.target.value })}
            className={INPUT_CLASS}
          >
            {SPELL_SCHOOLS.map((school) => (
              <option key={school} value={school}>
                {school}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className={LABEL_CLASS}>Casting Time</label>
          <input
            type="text"
            value={data.castingTime}
            onChange={(e) => update({ castingTime: e.target.value })}
            placeholder="1 action"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>Range</label>
          <input
            type="text"
            value={data.range}
            onChange={(e) => update({ range: e.target.value })}
            placeholder="150 feet"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>Components</label>
          <input
            type="text"
            value={data.components}
            onChange={(e) => update({ components: e.target.value })}
            placeholder="V, S, M (bat guano)"
            className={INPUT_CLASS}
          />
        </div>

        <div>
          <label className={LABEL_CLASS}>Duration</label>
          <input
            type="text"
            value={data.duration}
            onChange={(e) => update({ duration: e.target.value })}
            placeholder="Concentration, up to 1 minute"
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div className="flex flex-wrap gap-6">
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={data.concentration}
            onChange={(e) => update({ concentration: e.target.checked })}
            className="h-4 w-4 accent-purple-600"
          />
          <span>Concentration</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={data.ritual}
            onChange={(e) => update({ ritual: e.target.checked })}
            className="h-4 w-4 accent-purple-600"
          />
          <span>Ritual</span>
        </label>
      </div>

      <div>
        <label className={LABEL_CLASS}>Classes (oddělené čárkou)</label>
        <input
          type="text"
          value={(data.classes ?? []).join(', ')}
          onChange={(e) =>
            update({
              classes: e.target.value
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean),
            })
          }
          placeholder="Wizard, Sorcerer"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label className={LABEL_CLASS}>At Higher Levels</label>
        <textarea
          rows={2}
          value={data.higherLevels ?? ''}
          onChange={(e) => update({ higherLevels: e.target.value })}
          placeholder="When you cast this spell using a spell slot of 4th level or higher…"
          className={INPUT_CLASS}
        />
      </div>
    </div>
  );
}

function LocationFormFields({
  data,
  onChange,
}: {
  data: LocationData;
  onChange: (next: LocationData) => void;
}) {
  const update = (patch: Partial<LocationData>) =>
    onChange({ ...data, ...patch });

  return (
    <div className="space-y-4">
      <div>
        <label className={LABEL_CLASS}>Oblast / Patro</label>
        <input
          type="text"
          value={data.region ?? ''}
          onChange={(e) => update({ region: e.target.value })}
          placeholder="Severní čtvrť, 1. patro krypty…"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label className={LABEL_CLASS}>Read-aloud (popis pro hráče)</label>
        <textarea
          rows={3}
          value={data.readAloud ?? ''}
          onChange={(e) => update({ readAloud: e.target.value })}
          placeholder="Text, který můžeš přímo přečíst, když družina vstoupí…"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label className={LABEL_CLASS}>Tajemství, pasti &amp; DM poznámky</label>
        <textarea
          rows={3}
          value={data.secretsAndTraps ?? ''}
          onChange={(e) => update({ secretsAndTraps: e.target.value })}
          placeholder="DC 14 Investigation najde tajný spínač za knihovnou…"
          className={INPUT_CLASS}
        />
      </div>

      <div className="space-y-4 border-t border-stone-200 pt-4 dark:border-stone-800">
        <CardLinkPicker
          label="Postavy & Tvorové v lokaci"
          targetType="creature"
          selectedIds={data.creatureCardIds ?? []}
          onChange={(creatureCardIds) => update({ creatureCardIds })}
          placeholder="Připojit NPC nebo příšeru v této lokaci…"
        />
        <CardLinkPicker
          label="Itemy & Poklady v lokaci"
          targetType="item"
          selectedIds={data.itemCardIds ?? []}
          onChange={(itemCardIds) => update({ itemCardIds })}
          placeholder="Připojit předmět, stopu nebo poklad…"
        />
      </div>
    </div>
  );
}

function RuleFormFields({
  data,
  onChange,
}: {
  data: RuleData;
  onChange: (next: RuleData) => void;
}) {
  const table = data.quickTable;

  const enableTable = () =>
    onChange({
      ...data,
      quickTable: {
        headers: ['Položka', 'Efekt / Hodnota'],
        rows: [['', '']],
      },
    });

  const removeTable = () => {
    const next = { ...data };
    delete next.quickTable;
    onChange(next);
  };

  const addColumn = () => {
    if (!table) return;
    onChange({
      ...data,
      quickTable: {
        headers: [...table.headers, `Sloupec ${table.headers.length + 1}`],
        rows: table.rows.map((r) => [...r, '']),
      },
    });
  };

  const addRow = () => {
    if (!table) return;
    onChange({
      ...data,
      quickTable: {
        ...table,
        rows: [...table.rows, table.headers.map(() => '')],
      },
    });
  };

  const updateHeader = (colIdx: number, val: string) => {
    if (!table) return;
    onChange({
      ...data,
      quickTable: {
        ...table,
        headers: table.headers.map((h, i) => (i === colIdx ? val : h)),
      },
    });
  };

  const updateCell = (rowIdx: number, colIdx: number, val: string) => {
    if (!table) return;
    onChange({
      ...data,
      quickTable: {
        ...table,
        rows: table.rows.map((row, r) =>
          r === rowIdx ? row.map((cell, c) => (c === colIdx ? val : cell)) : row,
        ),
      },
    });
  };

  const removeRow = (rowIdx: number) => {
    if (!table) return;
    onChange({
      ...data,
      quickTable: {
        ...table,
        rows: table.rows.filter((_, r) => r !== rowIdx),
      },
    });
  };

  return (
    <div className="space-y-4">
      <div>
        <label className={LABEL_CLASS}>Kategorie pravidla</label>
        <select
          value={data.category}
          onChange={(e) =>
            onChange({
              ...data,
              category: e.target.value as RuleData['category'],
            })
          }
          className={INPUT_CLASS}
        >
          {RULE_CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-3 rounded-xl border border-stone-200 p-3.5 dark:border-stone-800">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400">
              Rychlá tabulka (pro DM Screen)
            </div>
            <p className="text-xs text-stone-400">
              Volitelná kompaktní tabulka (např. Cover, Typical DC, Ceny).
            </p>
          </div>
          {!table ? (
            <button
              type="button"
              onClick={enableTable}
              className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200"
            >
              <Plus className="h-3.5 w-3.5" /> Přidat tabulku
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={addColumn}
                className="rounded-lg bg-stone-100 px-2 py-1 text-xs font-medium hover:bg-stone-200 dark:bg-stone-800"
              >
                + Sloupec
              </button>
              <button
                type="button"
                onClick={addRow}
                className="rounded-lg bg-stone-100 px-2 py-1 text-xs font-medium hover:bg-stone-200 dark:bg-stone-800"
              >
                + Řádek
              </button>
              <button
                type="button"
                onClick={removeTable}
                className="rounded-lg px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/50"
              >
                Smazat tabulku
              </button>
            </div>
          )}
        </div>

        {table && (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr>
                  {table.headers.map((header, cIdx) => (
                    <th key={cIdx} className="p-1">
                      <input
                        type="text"
                        value={header}
                        onChange={(e) => updateHeader(cIdx, e.target.value)}
                        className="w-full rounded-lg border border-stone-300 bg-stone-100 px-2 py-1.5 font-semibold outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-800"
                      />
                    </th>
                  ))}
                  <th className="w-8" />
                </tr>
              </thead>
              <tbody>
                {table.rows.map((row, rIdx) => (
                  <tr key={rIdx}>
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="p-1">
                        <input
                          type="text"
                          value={cell}
                          onChange={(e) =>
                            updateCell(rIdx, cIdx, e.target.value)
                          }
                          className="w-full rounded-lg border border-stone-300 bg-white px-2 py-1.5 outline-none focus:border-amber-500 dark:border-stone-700 dark:bg-stone-950"
                        />
                      </td>
                    ))}
                    <td className="p-1 text-center">
                      <button
                        type="button"
                        onClick={() => removeRow(rIdx)}
                        className="rounded p-1 text-stone-400 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function NoteFormFields({
  data,
  onChange,
}: {
  data: NoteData;
  onChange: (next: NoteData) => void;
}) {
  return (
    <div>
      <label className={LABEL_CLASS}>Kategorie poznámky</label>
      <input
        type="text"
        value={data.category ?? ''}
        onChange={(e) => onChange({ ...data, category: e.target.value })}
        placeholder="Lore, Frakce, Quest, Stopa…"
        className={INPUT_CLASS}
      />
    </div>
  );
}

export function CardFormFields({
  type,
  data,
  onChange,
  currentCardId,
}: {
  type: CardType;
  data: Card['data'];
  onChange: (next: Card['data']) => void;
  currentCardId?: string;
}) {
  switch (type) {
    case 'creature':
      return (
        <CreatureFormFields
          data={data as CreatureData}
          onChange={(d) => onChange(d)}
          currentCardId={currentCardId}
        />
      );
    case 'ability':
      return (
        <AbilityFormFields
          data={data as AbilityData}
          onChange={(d) => onChange(d)}
        />
      );
    case 'item':
      return (
        <ItemFormFields data={data as ItemData} onChange={(d) => onChange(d)} />
      );
    case 'spell':
      return (
        <SpellFormFields
          data={data as SpellData}
          onChange={(d) => onChange(d)}
        />
      );
    case 'location':
      return (
        <LocationFormFields
          data={data as LocationData}
          onChange={(d) => onChange(d)}
        />
      );
    case 'rule':
      return (
        <RuleFormFields data={data as RuleData} onChange={(d) => onChange(d)} />
      );
    case 'note':
      return (
        <NoteFormFields data={data as NoteData} onChange={(d) => onChange(d)} />
      );
  }
}

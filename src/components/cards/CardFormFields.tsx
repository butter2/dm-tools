import { useLiveQuery } from 'dexie-react-hooks';
import { Copy, Plus, Swords, Trash2 } from 'lucide-react';
import { db } from '../../db/database';
import type {
  AttackKind,
  AttackSpec,
  Card,
  CardType,
  CreatureData,
  ItemData,
  LocationData,
  NamedEntry,
  NoteData,
  RuleData,
  SpellData,
  StatBlockData,
  StatBlockMode,
} from '../../types/models';
import {
  ATTACK_KINDS,
  CREATURE_SIZES,
  DAMAGE_TYPES,
  ITEM_RARITIES,
  RULE_CATEGORIES,
  SPELL_SCHOOLS,
  createDefaultRoleplay,
  createDefaultStatBlock,
  formatAbilityModifier,
  hasRoleplayContent,
} from './cardMeta';
import { CardLinkPicker } from './CardLinkPicker';

const INPUT_CLASS =
  'w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-stone-700 dark:bg-stone-950';

const LABEL_CLASS =
  'mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-400';

function createDefaultAttack(): AttackSpec {
  return {
    kind: 'melee-weapon',
    toHit: '+4',
    reachOrRange: '5 ft.',
    damage: '1d6 + 2',
    damageType: 'slashing',
    extraDamage: '',
  };
}

function NamedEntryListEditor({
  title,
  entries,
  onChange,
  allowAttack = false,
}: {
  title: string;
  entries: NamedEntry[];
  onChange: (next: NamedEntry[]) => void;
  allowAttack?: boolean;
}) {
  const addEntry = () => onChange([...entries, { name: '', description: '' }]);
  const addAttack = () =>
    onChange([
      ...entries,
      { name: '', description: '', attack: createDefaultAttack() },
    ]);
  const removeEntry = (idx: number) =>
    onChange(entries.filter((_, i) => i !== idx));
  const updateEntry = (idx: number, patch: Partial<NamedEntry>) =>
    onChange(entries.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  const updateAttack = (idx: number, patch: Partial<AttackSpec>) =>
    onChange(
      entries.map((item, i) =>
        i === idx && item.attack
          ? { ...item, attack: { ...item.attack, ...patch } }
          : item,
      ),
    );

  return (
    <div className="space-y-2 rounded-xl border border-stone-200 p-3.5 dark:border-stone-800">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400">
          {title} ({entries.length})
        </span>
        <div className="flex items-center gap-1.5">
          {allowAttack && (
            <button
              type="button"
              onClick={addAttack}
              className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2.5 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-200 dark:bg-rose-900/40 dark:text-rose-200 dark:hover:bg-rose-900/60"
            >
              <Swords className="h-3.5 w-3.5" /> + Přidat útok
            </button>
          )}
          <button
            type="button"
            onClick={addEntry}
            className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
          >
            <Plus className="h-3.5 w-3.5" />{' '}
            {allowAttack ? 'Přidat akci' : 'Přidat'}
          </button>
        </div>
      </div>

      {entries.length === 0 ? (
        <p className="text-xs italic text-stone-400">Žádné položky.</p>
      ) : (
        <div className="space-y-3">
          {entries.map((entry, idx) => (
            <div
              key={idx}
              className="space-y-2.5 rounded-lg bg-stone-50 p-3 dark:bg-stone-800/50"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={entry.name}
                  onChange={(e) => updateEntry(idx, { name: e.target.value })}
                  placeholder={
                    entry.attack
                      ? 'Název útoku (např. Claws, Bite, Longsword…)'
                      : 'Název (např. Multiattack, Nimble Escape, Fire Breath…)'
                  }
                  className={INPUT_CLASS}
                />
                {allowAttack && !entry.attack && (
                  <button
                    type="button"
                    onClick={() =>
                      updateEntry(idx, { attack: createDefaultAttack() })
                    }
                    title="Převést na strukturovaný útok"
                    className="shrink-0 rounded-lg border border-rose-200 bg-rose-50 px-2 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/50 dark:text-rose-300"
                  >
                    + Útok
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => removeEntry(idx)}
                  title="Odebrat položku"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>

              {entry.attack && (
                <div className="space-y-2 rounded-xl border border-rose-200/70 bg-white/80 p-2.5 dark:border-rose-900/50 dark:bg-stone-900/70">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <div>
                      <label className={LABEL_CLASS}>Typ útoku</label>
                      <select
                        value={entry.attack.kind}
                        onChange={(e) =>
                          updateAttack(idx, {
                            kind: e.target.value as AttackKind,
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
                      <label className={LABEL_CLASS}>To Hit</label>
                      <input
                        type="text"
                        value={entry.attack.toHit}
                        onChange={(e) =>
                          updateAttack(idx, { toHit: e.target.value })
                        }
                        placeholder="+5"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Reach / Range</label>
                      <input
                        type="text"
                        value={entry.attack.reachOrRange}
                        onChange={(e) =>
                          updateAttack(idx, { reachOrRange: e.target.value })
                        }
                        placeholder="5 ft. / 80/320 ft."
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                    <div>
                      <label className={LABEL_CLASS}>Damage</label>
                      <input
                        type="text"
                        value={entry.attack.damage}
                        onChange={(e) =>
                          updateAttack(idx, { damage: e.target.value })
                        }
                        placeholder="2d6 + 4"
                        className={INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className={LABEL_CLASS}>Damage Type</label>
                      <select
                        value={entry.attack.damageType}
                        onChange={(e) =>
                          updateAttack(idx, { damageType: e.target.value })
                        }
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
                        value={entry.attack.extraDamage ?? ''}
                        onChange={(e) =>
                          updateAttack(idx, { extraDamage: e.target.value })
                        }
                        placeholder="+ 1d6 poison"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>
                </div>
              )}

              <textarea
                rows={2}
                value={entry.description}
                onChange={(e) =>
                  updateEntry(idx, { description: e.target.value })
                }
                placeholder={
                  entry.attack
                    ? 'Volitelný doplňující efekt (např. DC 13 STR save or knocked Prone)…'
                    : 'Popis akce / schopnosti…'
                }
                className={INPUT_CLASS}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function StatBlockEditorFields({
  data,
  onChange,
}: {
  data: StatBlockData;
  onChange: (next: StatBlockData) => void;
}) {
  const update = (patch: Partial<StatBlockData>) =>
    onChange({ ...data, ...patch });

  const setAbility = (key: keyof StatBlockData['abilities'], raw: string) => {
    const num = Math.max(1, Math.min(30, Number(raw) || 10));
    update({ abilities: { ...data.abilities, [key]: num } });
  };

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

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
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
      </div>

      {/* 6 Abilities */}
      <div>
        <span className={LABEL_CLASS}>Ability Scores</span>
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
          {(
            ['str', 'dex', 'con', 'int', 'wis', 'cha'] as Array<
              keyof StatBlockData['abilities']
            >
          ).map((key) => (
            <div
              key={key}
              className="rounded-xl border border-stone-200 bg-stone-50/70 p-2 text-center dark:border-stone-800 dark:bg-stone-800/40"
            >
              <label className="block text-[11px] font-bold uppercase text-stone-500">
                {key}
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

      <NamedEntryListEditor
        title="Actions (Útoky & Akce)"
        entries={data.actions}
        onChange={(actions) => update({ actions })}
        allowAttack
      />
      <NamedEntryListEditor
        title="Traits / Special Abilities"
        entries={data.traits}
        onChange={(traits) => update({ traits })}
      />
      <NamedEntryListEditor
        title="Bonus Actions"
        entries={data.bonusActions ?? []}
        onChange={(bonusActions) => update({ bonusActions })}
        allowAttack
      />
      <NamedEntryListEditor
        title="Reactions"
        entries={data.reactions ?? []}
        onChange={(reactions) => update({ reactions })}
        allowAttack
      />
      <NamedEntryListEditor
        title="Legendary Actions"
        entries={data.legendaryActions ?? []}
        onChange={(legendaryActions) => update({ legendaryActions })}
        allowAttack
      />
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
    } else if (mode === 'template') {
      onChange({
        ...data,
        statBlockMode: 'template',
      });
    } else {
      onChange({
        ...data,
        statBlockMode: 'none',
      });
    }
  };

  const convertTemplateToInline = () => {
    if (
      templateCard &&
      templateCard.type === 'creature' &&
      templateCard.data.statBlock
    ) {
      onChange({
        ...data,
        statBlockMode: 'inline',
        statBlock: structuredClone(templateCard.data.statBlock),
        statBlockTemplateId: undefined,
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

      {/* 2. Volitelná sekce: Bojový Stat Block */}
      <div className="space-y-4 rounded-2xl border border-stone-200 p-4 dark:border-stone-800">
        <div>
          <h3 className="text-sm font-bold">Bojový Stat Block (D&amp;D 5e)</h3>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Můžeš ho vynechat, vyplnit vlastní přímo na této kartě, nebo připojit
            hotovou SRD šablonu (např. Veteran, Guard).
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-stone-100 p-1 dark:bg-stone-800">
          {(
            [
              ['none', 'Bez stat blocku'],
              ['inline', 'Vlastní přímo zde'],
              ['template', 'Šablona (např. SRD)'],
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
              label="Vyber kartu se stat blockem (šablona)"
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
              placeholder="Hledej např. Veteran, Guard, Goblin…"
              emptyHint="Zatím není žádná jiná karta s vlastním stat blockem."
            />

            {templateCard &&
              templateCard.type === 'creature' &&
              templateCard.data.statBlock && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-stone-50 px-3.5 py-2.5 text-xs dark:bg-stone-800/60">
                  <span className="text-stone-600 dark:text-stone-300">
                    Šablona <strong>{templateCard.title}</strong> (AC{' '}
                    {templateCard.data.statBlock.ac}, HP{' '}
                    {templateCard.data.statBlock.hp}, CR{' '}
                    {templateCard.data.statBlock.cr}) se zobrazí přímo v této
                    kartě.
                  </span>
                  <button
                    type="button"
                    onClick={convertTemplateToInline}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1.5 font-semibold text-white hover:bg-amber-700"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Převést na vlastní kopii k úpravě
                  </button>
                </div>
              )}
          </div>
        )}
      </div>

      {/* 3. Provázané karty (Lokace, Itemy, Spelly) */}
      <div className="space-y-4 rounded-2xl border border-stone-200 p-4 dark:border-stone-800">
        <div>
          <h3 className="text-sm font-bold">
            Provázané karty (Lokace, Itemy, Spelly)
          </h3>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            Připojené karty půjde během hry otevřít jedním klikem přímo z této
            karty (a automaticky se propíší i zpětné vazby).
          </p>
        </div>

        <CardLinkPicker
          label="Lokace (kde se vyskytuje)"
          targetType="location"
          selectedIds={data.locationCardIds ?? []}
          onChange={(locationCardIds) => onChange({ ...data, locationCardIds })}
          placeholder="Připojit kartu lokace…"
          emptyHint="Žádná lokace nenalezena. Můžeš ji založit v kartách."
        />

        <CardLinkPicker
          label="Itemy & Vybavení (co má u sebe / poklad)"
          targetType="item"
          selectedIds={data.itemCardIds ?? []}
          onChange={(itemCardIds) => onChange({ ...data, itemCardIds })}
          placeholder="Připojit zbraň, lektvar nebo quest item…"
          emptyHint="Žádný item nenalezen."
        />

        <CardLinkPicker
          label="Spelly (sesílaná kouzla)"
          targetType="spell"
          selectedIds={data.spellCardIds ?? []}
          onChange={(spellCardIds) => onChange({ ...data, spellCardIds })}
          placeholder="Připojit kouzlo (např. Fireball, Shield…)"
          emptyHint="Žádný spell nenalezen."
        />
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

function ItemFormFields({
  data,
  onChange,
}: {
  data: ItemData;
  onChange: (next: ItemData) => void;
}) {
  const update = (patch: Partial<ItemData>) => onChange({ ...data, ...patch });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={LABEL_CLASS}>Kategorie</label>
          <input
            type="text"
            value={data.category ?? ''}
            onChange={(e) => update({ category: e.target.value })}
            placeholder="Weapon, Potion, Wondrous Item…"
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
            placeholder="50 gp"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Weight</label>
          <input
            type="text"
            value={data.weight ?? ''}
            onChange={(e) => update({ weight: e.target.value })}
            placeholder="0.5 lb."
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Properties</label>
          <input
            type="text"
            value={data.properties ?? ''}
            onChange={(e) => update({ properties: e.target.value })}
            placeholder="Finesse, Light"
            className={INPUT_CLASS}
          />
        </div>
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
    case 'item':
      return (
        <ItemFormFields data={data as ItemData} onChange={(d) => onChange(d)} />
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

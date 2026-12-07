import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Trash2 } from 'lucide-react';
import { db } from '../../db/database';
import type {
  Card,
  CardType,
  ItemData,
  LocationData,
  MonsterData,
  NamedEntry,
  NoteData,
  NpcData,
  RuleData,
  SpellData,
} from '../../types/models';
import {
  CREATURE_SIZES,
  ITEM_RARITIES,
  RULE_CATEGORIES,
  SPELL_SCHOOLS,
  formatAbilityModifier,
} from './cardMeta';

const INPUT_CLASS =
  'w-full rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-stone-700 dark:bg-stone-950';

const LABEL_CLASS = 'mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-400';

function NamedEntryListEditor({
  title,
  entries,
  onChange,
}: {
  title: string;
  entries: NamedEntry[];
  onChange: (next: NamedEntry[]) => void;
}) {
  const addEntry = () => onChange([...entries, { name: '', description: '' }]);
  const removeEntry = (idx: number) =>
    onChange(entries.filter((_, i) => i !== idx));
  const updateEntry = (idx: number, patch: Partial<NamedEntry>) =>
    onChange(entries.map((item, i) => (i === idx ? { ...item, ...patch } : item)));

  return (
    <div className="space-y-2 rounded-xl border border-stone-200 p-3.5 dark:border-stone-800">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-stone-600 dark:text-stone-400">
          {title} ({entries.length})
        </span>
        <button
          type="button"
          onClick={addEntry}
          className="inline-flex items-center gap-1 rounded-lg bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-700 hover:bg-stone-200 dark:bg-stone-800 dark:text-stone-200 dark:hover:bg-stone-700"
        >
          <Plus className="h-3.5 w-3.5" /> Přidat
        </button>
      </div>

      {entries.length === 0 ? (
        <p className="text-xs italic text-stone-400">Žádné položky.</p>
      ) : (
        <div className="space-y-3">
          {entries.map((entry, idx) => (
            <div
              key={idx}
              className="space-y-2 rounded-lg bg-stone-50 p-3 dark:bg-stone-800/50"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={entry.name}
                  onChange={(e) => updateEntry(idx, { name: e.target.value })}
                  placeholder="Název (např. Scimitar, Nimble Escape…)"
                  className={INPUT_CLASS}
                />
                <button
                  type="button"
                  onClick={() => removeEntry(idx)}
                  title="Odebrat položku"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-stone-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
              <textarea
                rows={2}
                value={entry.description}
                onChange={(e) =>
                  updateEntry(idx, { description: e.target.value })
                }
                placeholder="Popis efektu, útoku (+4 to hit, 1d6+2 slashing)…"
                className={INPUT_CLASS}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function MonsterFormFields({
  data,
  onChange,
}: {
  data: MonsterData;
  onChange: (next: MonsterData) => void;
}) {
  const update = (patch: Partial<MonsterData>) => onChange({ ...data, ...patch });

  const setAbility = (key: keyof MonsterData['abilities'], raw: string) => {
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
              keyof MonsterData['abilities']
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
        title="Traits / Special Abilities"
        entries={data.traits}
        onChange={(traits) => update({ traits })}
      />
      <NamedEntryListEditor
        title="Actions"
        entries={data.actions}
        onChange={(actions) => update({ actions })}
      />
      <NamedEntryListEditor
        title="Bonus Actions"
        entries={data.bonusActions ?? []}
        onChange={(bonusActions) => update({ bonusActions })}
      />
      <NamedEntryListEditor
        title="Reactions"
        entries={data.reactions ?? []}
        onChange={(reactions) => update({ reactions })}
      />
      <NamedEntryListEditor
        title="Legendary Actions"
        entries={data.legendaryActions ?? []}
        onChange={(legendaryActions) => update({ legendaryActions })}
      />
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

function NpcFormFields({
  data,
  onChange,
}: {
  data: NpcData;
  onChange: (next: NpcData) => void;
}) {
  const monsters = useLiveQuery(
    () => db.cards.where('type').equals('monster').sortBy('title'),
    [],
  );

  const update = (patch: Partial<NpcData>) => onChange({ ...data, ...patch });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={LABEL_CLASS}>Role / Povolání</label>
          <input
            type="text"
            value={data.role ?? ''}
            onChange={(e) => update({ role: e.target.value })}
            placeholder="Hostinský, Velitel stráží…"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Rasa</label>
          <input
            type="text"
            value={data.race ?? ''}
            onChange={(e) => update({ race: e.target.value })}
            placeholder="Trpaslík, Člověk…"
            className={INPUT_CLASS}
          />
        </div>
        <div>
          <label className={LABEL_CLASS}>Typická lokace</label>
          <input
            type="text"
            value={data.locationLabel ?? ''}
            onChange={(e) => update({ locationLabel: e.target.value })}
            placeholder="Hospoda U Zeleného draka"
            className={INPUT_CLASS}
          />
        </div>
      </div>

      <div>
        <label className={LABEL_CLASS}>
          Propojený Stat Block <span className="font-normal text-stone-400">(volitelné)</span>
        </label>
        <select
          value={data.statBlockCardId ?? ''}
          onChange={(e) =>
            update({ statBlockCardId: e.target.value || undefined })
          }
          className={INPUT_CLASS}
        >
          <option value="">— Žádný —</option>
          {(monsters ?? []).map((m) => (
            <option key={m.id} value={m.id}>
              {m.title}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className={LABEL_CLASS}>Vzhled, hlas &amp; manýrismus</label>
        <textarea
          rows={2}
          value={data.appearance ?? ''}
          onChange={(e) => update({ appearance: e.target.value })}
          placeholder="Jizva přes obočí, mluví tiše a pomalu…"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label className={LABEL_CLASS}>Motivace</label>
        <textarea
          rows={2}
          value={data.motivation ?? ''}
          onChange={(e) => update({ motivation: e.target.value })}
          placeholder="Co chce, čeho se bojí…"
          className={INPUT_CLASS}
        />
      </div>

      <div>
        <label className={LABEL_CLASS}>Tajemství (jen pro DM)</label>
        <textarea
          rows={2}
          value={data.secret ?? ''}
          onChange={(e) => update({ secret: e.target.value })}
          placeholder="Ve skutečnosti donáší cechu zlodějů…"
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

      {/* Editor rychlé tabulky pro DM Screen */}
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
}: {
  type: CardType;
  data: Card['data'];
  onChange: (next: Card['data']) => void;
}) {
  switch (type) {
    case 'monster':
      return (
        <MonsterFormFields
          data={data as MonsterData}
          onChange={(d) => onChange(d)}
        />
      );
    case 'spell':
      return (
        <SpellFormFields
          data={data as SpellData}
          onChange={(d) => onChange(d)}
        />
      );
    case 'npc':
      return (
        <NpcFormFields data={data as NpcData} onChange={(d) => onChange(d)} />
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

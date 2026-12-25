import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { createCard } from '../../db/cardRepository';
import { createEmptyDoc } from '../../db/repositories';
import { useSettingsStore } from '../../store/useSettingsStore';
import type { Card, CardType, NoteSubtype, Ruleset } from '../../types/models';
import {
  CARD_TYPES,
  CARD_TYPE_META,
  NOTE_SUBTYPES,
  NOTE_SUBTYPE_META,
  createDefaultCardData,
} from '../cards/cardMeta';
import { CardTypeIcon } from '../cards/CardTypeIcon';

interface QuickCreateCardModalProps {
  initialTitle: string;
  campaignId?: string | null;
  campaignRuleset?: Ruleset;
  onCreated: (card: Card) => void;
  onClose: () => void;
}

export function QuickCreateCardModal({
  initialTitle,
  campaignId,
  campaignRuleset,
  onCreated,
  onClose,
}: QuickCreateCardModalProps) {
  const defaultRuleset = useSettingsStore((s) => s.defaultRuleset);
  const [type, setType] = useState<CardType>('creature');
  const [noteSubtype, setNoteSubtype] = useState<NoteSubtype>('note');
  const [title, setTitle] = useState(initialTitle);
  const [summary, setSummary] = useState('');
  const [saving, setSaving] = useState(false);

  // Pravidla a spelly typicky chceme globálně, příběhové karty do kampaně (pokud jsme v kampani)
  const isGlobalByDefault = (t: CardType) =>
    !campaignId || t === 'rule' || t === 'spell';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setSaving(true);
    try {
      const globalScope = isGlobalByDefault(type);
      const created = await createCard({
        type,
        title: title.trim(),
        aliases: [],
        tags: [],
        scope: globalScope ? 'global' : 'campaign',
        campaignId: globalScope ? null : (campaignId ?? null),
        ruleset: campaignRuleset ?? defaultRuleset,
        rulePackId: globalScope ? 'homebrew' : null,
        isSystem: false,
        summary: summary.trim() || undefined,
        body: createEmptyDoc(),
        data:
          type === 'note'
            ? { subtype: noteSubtype }
            : createDefaultCardData(type),
      } as Omit<Card, 'id' | 'plainText' | 'createdAt' | 'updatedAt'>);
      onCreated(created);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-stone-950/60 backdrop-blur-[1px]"
      />
      <form
        onSubmit={handleSubmit}
        className="relative z-10 w-full max-w-lg rounded-2xl border border-stone-200 bg-white p-5 shadow-2xl dark:border-stone-700 dark:bg-stone-900"
      >
        <div className="flex items-center justify-between border-b border-stone-200 pb-3 dark:border-stone-800">
          <h2 className="text-base font-bold">Rychle založit novou kartu</h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-stone-600 dark:text-stone-400">
              Typ karty
            </label>
            <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
              {CARD_TYPES.map((t) => {
                const meta = CARD_TYPE_META[t];
                const active = type === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setType(t)}
                    className={`flex items-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition ${
                      active
                        ? `${meta.badgeClass} border-amber-500 ring-2 ring-amber-500/30`
                        : 'border-stone-200 text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800'
                    }`}
                  >
                    <CardTypeIcon type={t} className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{meta.label}</span>
                  </button>
                );
              })}
            </div>

            {type === 'note' && (
              <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {NOTE_SUBTYPES.map((st) => {
                  const stMeta = NOTE_SUBTYPE_META[st];
                  const active = noteSubtype === st;
                  return (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setNoteSubtype(st)}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition ${
                        active
                          ? `${stMeta.badgeClass} border-amber-500 ring-1 ring-amber-500/40`
                          : 'border-stone-200 text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800'
                      }`}
                    >
                      <CardTypeIcon
                        type="note"
                        noteSubtype={st}
                        className="h-3.5 w-3.5 shrink-0"
                      />
                      <span>{stMeta.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-400">
              Název karty *
            </label>
            <input
              type="text"
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Např. Kovář Borin, Hospoda U Zeleného draka…"
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-semibold outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-stone-700 dark:bg-stone-950"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-stone-600 dark:text-stone-400">
              Krátké shrnutí{' '}
              <span className="font-normal text-stone-400">
                (volitelné — detaily doplníš později v editoru karet)
              </span>
            </label>
            <input
              type="text"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              placeholder="1 věta pro orientaci…"
              className="w-full rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-stone-700 dark:bg-stone-950"
            />
          </div>

          <p className="text-xs text-stone-400">
            Uloží se jako{' '}
            <strong>
              {isGlobalByDefault(type) ? 'globální karta' : 'karta této kampaně'}
            </strong>{' '}
            a rovnou se vloží jako @pilulka do textu.
          </p>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            Zrušit
          </button>
          <button
            type="submit"
            disabled={!title.trim() || saving}
            className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50"
          >
            Vytvořit a vložit
          </button>
        </div>
      </form>
    </div>
  );
}

import { useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { Plus, Search, X } from 'lucide-react';
import { db } from '../../db/database';
import type { Card, CardType } from '../../types/models';
import { CARD_TYPE_META, normalizeSearchText } from './cardMeta';
import { CardTypeIcon } from './CardTypeIcon';

interface CardLinkPickerProps {
  label: string;
  targetType: CardType;
  selectedIds: string[];
  onChange: (nextIds: string[]) => void;
  multiple?: boolean;
  excludeCardId?: string;
  filterFn?: (card: Card) => boolean;
  placeholder?: string;
  emptyHint?: string;
}

export function CardLinkPicker({
  label,
  targetType,
  selectedIds,
  onChange,
  multiple = true,
  excludeCardId,
  filterFn,
  placeholder = 'Vyhledat a přidat kartu…',
  emptyHint,
}: CardLinkPickerProps) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const candidates = useLiveQuery(
    () => db.cards.where('type').equals(targetType).sortBy('title'),
    [targetType],
  );

  const cardMap = useMemo(() => {
    const map = new Map<string, Card>();
    for (const c of candidates ?? []) {
      map.set(c.id, c);
    }
    return map;
  }, [candidates]);

  const selectedCards = useMemo(
    () =>
      selectedIds
        .map((id) => cardMap.get(id))
        .filter((c): c is Card => Boolean(c)),
    [selectedIds, cardMap],
  );

  const filteredOptions = useMemo(() => {
    const q = normalizeSearchText(query.trim());
    return (candidates ?? [])
      .filter((c) => {
        if (excludeCardId && c.id === excludeCardId) return false;
        if (selectedIds.includes(c.id)) return false;
        if (c.hiddenInCatalog && !q) return false;
        if (filterFn && !filterFn(c)) return false;
        if (!q) return true;
        return (
          normalizeSearchText(c.title).includes(q) ||
          c.aliases.some((a) => normalizeSearchText(a).includes(q))
        );
      })
      .slice(0, 12);
  }, [candidates, excludeCardId, selectedIds, filterFn, query]);

  const meta = CARD_TYPE_META[targetType];

  const handleSelect = (cardId: string) => {
    if (multiple) {
      onChange([...selectedIds, cardId]);
    } else {
      onChange([cardId]);
      setOpen(false);
    }
    setQuery('');
  };

  const handleRemove = (cardId: string) => {
    onChange(selectedIds.filter((id) => id !== cardId));
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-semibold text-stone-600 dark:text-stone-400">
        {label}
      </label>

      {/* Vybrané pilulky */}
      {selectedCards.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selectedCards.map((card) => (
            <span
              key={card.id}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${meta.pillClass}`}
            >
              <CardTypeIcon type={card.type} className="h-3.5 w-3.5" />
              <span>{card.title}</span>
              <button
                type="button"
                onClick={() => handleRemove(card.id)}
                title="Odebrat vazbu"
                className="ml-0.5 rounded p-0.5 hover:bg-black/10 dark:hover:bg-white/10"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Vyhledávací pole pro přidání (u single-selectu schováme jen když už je vybráno, nebo dovolíme přepsat) */}
      {(multiple || selectedCards.length === 0) && (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
          <input
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onBlur={() => window.setTimeout(() => setOpen(false), 160)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder={placeholder}
            className="w-full rounded-xl border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 dark:border-stone-700 dark:bg-stone-950"
          />

          {open && (
            <div className="absolute left-0 right-0 z-20 mt-1 max-h-56 overflow-y-auto rounded-xl border border-stone-200 bg-white p-1.5 shadow-xl dark:border-stone-700 dark:bg-stone-900">
              {filteredOptions.length === 0 ? (
                <div className="px-3 py-2.5 text-xs text-stone-400">
                  {emptyHint ?? 'Žádná odpovídající karta nenalezena.'}
                </div>
              ) : (
                filteredOptions.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleSelect(opt.id);
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-stone-100 dark:hover:bg-stone-800"
                  >
                    <Plus className="h-3.5 w-3.5 shrink-0 text-stone-400" />
                    <span className="truncate font-medium">{opt.title}</span>
                    {opt.aliases.length > 0 && (
                      <span className="truncate text-xs text-stone-400">
                        ({opt.aliases[0]})
                      </span>
                    )}
                    {opt.ruleset !== 'any' && (
                      <span className="ml-auto shrink-0 rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-500 dark:bg-stone-800 dark:text-stone-400">
                        {opt.ruleset === '5e-2014' ? '2014' : '2024'}
                      </span>
                    )}
                  </button>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

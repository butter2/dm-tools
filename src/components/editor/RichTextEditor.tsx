import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import Placeholder from '@tiptap/extension-placeholder';
import { TableKit } from '@tiptap/extension-table';
import type { Range } from '@tiptap/core';
import type { SuggestionKeyDownProps } from '@tiptap/suggestion';
import { useLiveQuery } from 'dexie-react-hooks';
import {
  AtSign,
  Bold,
  CheckSquare,
  EyeOff,
  Heading1,
  Heading2,
  Heading3,
  Italic,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  Strikethrough,
  Table as TableIcon,
  Undo2,
} from 'lucide-react';
import { db } from '../../db/database';
import type { Card, RichTextDoc, Ruleset } from '../../types/models';
import { normalizeSearchText } from '../cards/cardMeta';
import {
  CardMention,
  type MentionPopupState,
} from './extensions/CardMention';
import { ReadAloudBlock } from './extensions/ReadAloudBlock';
import { DmSecretBlock } from './extensions/DmSecretBlock';
import { CardMentionPopup } from './CardMentionPopup';
import { QuickCreateCardModal } from './QuickCreateCardModal';

interface RichTextEditorProps {
  content: RichTextDoc;
  onChange: (nextDoc: RichTextDoc) => void;
  placeholder?: string;
  campaignId?: string | null;
  campaignRuleset?: Ruleset;
  onCardClick?: (cardId: string) => void;
  compact?: boolean;
}

function ToolbarButton({
  active = false,
  disabled = false,
  onClick,
  title,
  children,
}: {
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onMouseDown={(e) => {
        e.preventDefault();
        onClick();
      }}
      title={title}
      className={`flex h-8 min-w-8 items-center justify-center gap-1 rounded-lg px-2 text-xs font-semibold transition disabled:opacity-35 ${
        active
          ? 'bg-amber-100 text-amber-900 dark:bg-amber-900/50 dark:text-amber-200'
          : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900 dark:text-stone-300 dark:hover:bg-stone-800 dark:hover:text-stone-100'
      }`}
    >
      {children}
    </button>
  );
}

export function RichTextEditor({
  content,
  onChange,
  placeholder = 'Piš scénář… Použij @ pro vložení odkazu na kartu nebo pravidlo.',
  campaignId,
  campaignRuleset,
  onCardClick,
  compact = false,
}: RichTextEditorProps) {
  const [mentionState, setMentionState] = useState<MentionPopupState>({
    active: false,
    query: '',
    range: null,
    rect: null,
  });
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [quickCreate, setQuickCreate] = useState<{
    initialTitle: string;
    range: Range | null;
  } | null>(null);

  // Načtení všech karet dostupných v tomto kontextu (globální + aktuální kampaň, bez dílčích monster subkaret)
  const allCards = useLiveQuery(async () => {
    const cards = await db.cards.toArray();
    return cards.filter(
      (c) =>
        !c.hiddenInCatalog &&
        (c.scope === 'global' || (campaignId && c.campaignId === campaignId)),
    );
  }, [campaignId]);

  const filteredItems = useMemo(() => {
    const cards = allCards ?? [];
    const q = normalizeSearchText(mentionState.query.trim());

    const matches = q
      ? cards.filter(
          (c) =>
            normalizeSearchText(c.title).includes(q) ||
            c.aliases.some((a) => normalizeSearchText(a).includes(q)),
        )
      : cards;

    // Řazení: 1. Karty aktuální kampaně, 2. Přesnější shoda od začátku, 3. Shodná edice kampaně, 4. Abeceda
    return [...matches]
      .sort((a, b) => {
        const aInCamp = campaignId && a.campaignId === campaignId ? 0 : 1;
        const bInCamp = campaignId && b.campaignId === campaignId ? 0 : 1;
        if (aInCamp !== bInCamp) return aInCamp - bInCamp;

        if (q) {
          const aStarts = normalizeSearchText(a.title).startsWith(q) ? 0 : 1;
          const bStarts = normalizeSearchText(b.title).startsWith(q) ? 0 : 1;
          if (aStarts !== bStarts) return aStarts - bStarts;
        }

        if (campaignRuleset) {
          const aMatchRule =
            a.ruleset === campaignRuleset || a.ruleset === 'any' ? 0 : 1;
          const bMatchRule =
            b.ruleset === campaignRuleset || b.ruleset === 'any' ? 0 : 1;
          if (aMatchRule !== bMatchRule) return aMatchRule - bMatchRule;
        }

        return a.title.localeCompare(b.title, 'cs');
      })
      .slice(0, 8);
  }, [allCards, mentionState.query, campaignId, campaignRuleset]);

  // Reset výběru při změně query
  useEffect(() => {
    setSelectedIndex(0);
  }, [mentionState.query, mentionState.active]);

  // Refy pro bezchybnou synchronní obsluhu kláves z ProseMirror Suggestion pluginu
  const filteredRef = useRef<Card[]>([]);
  filteredRef.current = filteredItems;
  const selectedIndexRef = useRef(0);
  selectedIndexRef.current = selectedIndex;
  const mentionStateRef = useRef<MentionPopupState>(mentionState);
  mentionStateRef.current = mentionState;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const selectCardRef = useRef<(card: Card) => void>(() => {});
  const openQuickCreateRef = useRef<(initialTitle: string) => void>(() => {});

  const suggestionHandlers = useMemo(
    () => ({
      onUpdate: (next: MentionPopupState) => {
        setMentionState(next);
      },
      onKeyDown: ({ event }: SuggestionKeyDownProps) => {
        const items = filteredRef.current;
        const total = items.length + 1; // +1 pro položku „Vytvořit novou kartu“

        if (event.key === 'ArrowDown') {
          event.preventDefault();
          setSelectedIndex((prev) => (prev + 1) % total);
          return true;
        }
        if (event.key === 'ArrowUp') {
          event.preventDefault();
          setSelectedIndex((prev) => (prev - 1 + total) % total);
          return true;
        }
        if (event.key === 'Enter' || event.key === 'Tab') {
          event.preventDefault();
          const idx = selectedIndexRef.current;
          if (idx < items.length) {
            selectCardRef.current(items[idx]);
          } else {
            openQuickCreateRef.current(mentionStateRef.current.query.trim());
          }
          return true;
        }
        return false;
      },
    }),
    [],
  );

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TableKit.configure({
        table: { resizable: false },
      }),
      Placeholder.configure({ placeholder }),
      ReadAloudBlock,
      DmSecretBlock,
      CardMention.configure({
        onCardClick,
        suggestionHandlers,
      }),
    ],
    content,
    onUpdate: ({ editor: ed }) => {
      onChangeRef.current(ed.getJSON() as RichTextDoc);
    },
    editorProps: {
      attributes: {
        class: `dm-prose outline-none ${
          compact ? 'min-h-[150px] p-3.5 text-sm' : 'min-h-[380px] p-5 text-base'
        }`,
      },
    },
  });

  // Aktualizace callbacku onCardClick ve storage při změně propu
  useEffect(() => {
    if (!editor) return;
    const storage = (
      editor.storage as unknown as {
        cardMention?: { onCardClick?: (id: string) => void };
      }
    ).cardMention;
    if (storage) {
      storage.onCardClick = onCardClick;
    }
  }, [editor, onCardClick]);

  const handleSelectCard = useCallback(
    (card: Card) => {
      if (!editor) return;
      const range = mentionStateRef.current.range ?? undefined;
      editor.commands.insertCardMention(
        {
          cardId: card.id,
          cardType: card.type,
          fallbackLabel: card.title,
        },
        range,
      );
      setMentionState({ active: false, query: '', range: null, rect: null });
    },
    [editor],
  );

  const handleOpenQuickCreate = useCallback((initialTitle: string) => {
    const savedRange = mentionStateRef.current.range;
    setMentionState({ active: false, query: '', range: null, rect: null });
    setQuickCreate({ initialTitle, range: savedRange });
  }, []);

  selectCardRef.current = handleSelectCard;
  openQuickCreateRef.current = handleOpenQuickCreate;

  const handleCardCreated = (card: Card) => {
    if (!editor) return;
    editor.commands.insertCardMention(
      {
        cardId: card.id,
        cardType: card.type,
        fallbackLabel: card.title,
      },
      quickCreate?.range ?? undefined,
    );
    setQuickCreate(null);
  };

  if (!editor) return null;

  return (
    <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white dark:border-stone-700 dark:bg-stone-950">
      {/* Formátovací lišta (Google Docs styl) */}
      <div className="flex flex-wrap items-center gap-0.5 border-b border-stone-200 bg-stone-50/90 px-2 py-1.5 dark:border-stone-800 dark:bg-stone-900/90">
        {!compact && (
          <>
            <ToolbarButton
              active={editor.isActive('heading', { level: 1 })}
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 1 }).run()
              }
              title="Nadpis 1"
            >
              <Heading1 className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              active={editor.isActive('heading', { level: 2 })}
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 2 }).run()
              }
              title="Nadpis 2 (Scéna)"
            >
              <Heading2 className="h-4 w-4" />
            </ToolbarButton>
            <ToolbarButton
              active={editor.isActive('heading', { level: 3 })}
              onClick={() =>
                editor.chain().focus().toggleHeading({ level: 3 }).run()
              }
              title="Nadpis 3"
            >
              <Heading3 className="h-4 w-4" />
            </ToolbarButton>

            <span className="mx-1 h-5 w-px bg-stone-200 dark:bg-stone-700" />
          </>
        )}

        <ToolbarButton
          active={editor.isActive('bold')}
          onClick={() => editor.chain().focus().toggleBold().run()}
          title="Tučné (Ctrl+B)"
        >
          <Bold className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          active={editor.isActive('italic')}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          title="Kurzíva (Ctrl+I)"
        >
          <Italic className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          active={editor.isActive('strike')}
          onClick={() => editor.chain().focus().toggleStrike().run()}
          title="Přeškrtnuté"
        >
          <Strikethrough className="h-4 w-4" />
        </ToolbarButton>

        <span className="mx-1 h-5 w-px bg-stone-200 dark:bg-stone-700" />

        <ToolbarButton
          active={editor.isActive('bulletList')}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          title="Odrážkový seznam"
        >
          <List className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          active={editor.isActive('orderedList')}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          title="Číslovaný seznam"
        >
          <ListOrdered className="h-4 w-4" />
        </ToolbarButton>
        <ToolbarButton
          active={editor.isActive('taskList')}
          onClick={() => editor.chain().focus().toggleTaskList().run()}
          title="Checklist (odškrtávací body)"
        >
          <CheckSquare className="h-4 w-4" />
        </ToolbarButton>

        {!compact && (
          <>
            <span className="mx-1 h-5 w-px bg-stone-200 dark:bg-stone-700" />

            <ToolbarButton
              active={editor.isActive('readAloud')}
              onClick={() => editor.chain().focus().toggleReadAloud().run()}
              title="Read-aloud box (popis k přečtení hráčům)"
            >
              <Quote className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span className="hidden md:inline">Read-aloud</span>
            </ToolbarButton>
            <ToolbarButton
              active={editor.isActive('dmSecret')}
              onClick={() => editor.chain().focus().toggleDmSecret().run()}
              title="Tajná DM poznámka"
            >
              <EyeOff className="h-4 w-4 text-amber-600 dark:text-amber-400" />
              <span className="hidden md:inline">DM poznámka</span>
            </ToolbarButton>
            <ToolbarButton
              onClick={() => editor.chain().focus().setHorizontalRule().run()}
              title="Vodorovný oddělovač scény"
            >
              <Minus className="h-4 w-4" />
            </ToolbarButton>
          </>
        )}

        <ToolbarButton
          active={editor.isActive('table')}
          onClick={() =>
            editor
              .chain()
              .focus()
              .insertTable({ rows: 3, cols: 2, withHeaderRow: true })
              .run()
          }
          title="Vložit tabulku"
        >
          <TableIcon className="h-4 w-4" />
        </ToolbarButton>

        <span className="mx-1 h-5 w-px bg-stone-200 dark:bg-stone-700" />

        <ToolbarButton
          onClick={() => editor.chain().focus().insertContent('@').run()}
          title="Vložit odkaz na kartu (@)"
        >
          <AtSign className="h-4 w-4 text-amber-600 dark:text-amber-400" />
          <span className="hidden sm:inline">Vložit kartu</span>
        </ToolbarButton>

        <div className="ml-auto flex items-center gap-0.5">
          <ToolbarButton
            disabled={!editor.can().undo()}
            onClick={() => editor.chain().focus().undo().run()}
            title="Zpět (Ctrl+Z)"
          >
            <Undo2 className="h-4 w-4" />
          </ToolbarButton>
          <ToolbarButton
            disabled={!editor.can().redo()}
            onClick={() => editor.chain().focus().redo().run()}
            title="Znovu (Ctrl+Y)"
          >
            <Redo2 className="h-4 w-4" />
          </ToolbarButton>
        </div>
      </div>

      {/* Kontextový řádek pro tabulku (zobrazí se, když je kurzor uvnitř tabulky) */}
      {editor.isActive('table') && (
        <div className="flex flex-wrap items-center gap-1 border-b border-stone-200 bg-amber-50/50 px-3 py-1 text-xs dark:border-stone-800 dark:bg-amber-950/25">
          <span className="mr-1 font-semibold text-amber-900 dark:text-amber-300">
            Tabulka:
          </span>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              editor.chain().focus().addRowAfter().run();
            }}
            className="rounded px-2 py-0.5 font-medium text-stone-700 hover:bg-amber-100 dark:text-stone-200 dark:hover:bg-amber-900/40"
          >
            + Řádek
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              editor.chain().focus().deleteRow().run();
            }}
            className="rounded px-2 py-0.5 font-medium text-stone-700 hover:bg-amber-100 dark:text-stone-200 dark:hover:bg-amber-900/40"
          >
            − Řádek
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              editor.chain().focus().addColumnAfter().run();
            }}
            className="rounded px-2 py-0.5 font-medium text-stone-700 hover:bg-amber-100 dark:text-stone-200 dark:hover:bg-amber-900/40"
          >
            + Sloupec
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              editor.chain().focus().deleteColumn().run();
            }}
            className="rounded px-2 py-0.5 font-medium text-stone-700 hover:bg-amber-100 dark:text-stone-200 dark:hover:bg-amber-900/40"
          >
            − Sloupec
          </button>
          <button
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              editor.chain().focus().deleteTable().run();
            }}
            className="ml-auto rounded px-2 py-0.5 font-semibold text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950/40"
          >
            Smazat tabulku
          </button>
        </div>
      )}

      {/* Samotný obsah editoru */}
      <EditorContent editor={editor} />

      {/* Plovoucí @ našeptávač karet */}
      {mentionState.active && (
        <CardMentionPopup
          rect={mentionState.rect}
          query={mentionState.query}
          items={filteredItems}
          selectedIndex={selectedIndex}
          campaignId={campaignId}
          onSelectCard={handleSelectCard}
          onCreateNew={handleOpenQuickCreate}
        />
      )}

      {/* Rychlé založení nové karty za běhu */}
      {quickCreate && (
        <QuickCreateCardModal
          initialTitle={quickCreate.initialTitle}
          campaignId={campaignId}
          campaignRuleset={campaignRuleset}
          onCreated={handleCardCreated}
          onClose={() => {
            setQuickCreate(null);
            editor.commands.focus();
          }}
        />
      )}
    </div>
  );
}

import { useEffect, useRef } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import TaskList from '@tiptap/extension-task-list';
import TaskItem from '@tiptap/extension-task-item';
import { TableKit } from '@tiptap/extension-table';
import type { RichTextDoc } from '../../types/models';
import { CardMention } from './extensions/CardMention';
import { ReadAloudBlock } from './extensions/ReadAloudBlock';
import { DmSecretBlock } from './extensions/DmSecretBlock';

interface RichTextViewerProps {
  content: RichTextDoc;
  className?: string;
  onCardClick?: (cardId: string) => void;
  /** Pokud je předáno, dovolí v čtecím Play režimu odškrtávat checkboxy a ukládat změnu */
  onContentChange?: (nextDoc: RichTextDoc) => void;
}

export function RichTextViewer({
  content,
  className = '',
  onCardClick,
  onContentChange,
}: RichTextViewerProps) {
  const onChangeRef = useRef(onContentChange);
  onChangeRef.current = onContentChange;

  const editor = useEditor({
    editable: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [1, 2, 3, 4] },
      }),
      TaskList,
      TaskItem.configure({
        nested: true,
        onReadOnlyChecked: (_node, _checked) => {
          return Boolean(onChangeRef.current);
        },
      }),
      TableKit.configure({
        table: { resizable: false },
      }),
      ReadAloudBlock,
      DmSecretBlock,
      CardMention.configure({
        onCardClick,
      }),
    ],
    content,
    onUpdate: ({ editor: ed }) => {
      onChangeRef.current?.(ed.getJSON() as RichTextDoc);
    },
    editorProps: {
      attributes: {
        class: `dm-prose outline-none ${className}`,
      },
    },
  });

  // Synchronizace obsahu při přepnutí na jinou session nebo kartu
  const serialized = JSON.stringify(content);
  useEffect(() => {
    if (!editor) return;
    if (JSON.stringify(editor.getJSON()) !== serialized) {
      editor.commands.setContent(content, { emitUpdate: false });
    }
  }, [editor, serialized, content]);

  // Synchronizace callbacku kliknutí na kartu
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

  if (!editor) return null;

  return <EditorContent editor={editor} />;
}

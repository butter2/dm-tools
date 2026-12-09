import { Node, mergeAttributes, type Range } from '@tiptap/core';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { PluginKey } from '@tiptap/pm/state';
import Suggestion, {
  type SuggestionKeyDownProps,
  type SuggestionProps,
} from '@tiptap/suggestion';
import type { CardType } from '../../../types/models';
import { CardMentionNodeView } from './CardMentionNodeView';

export interface CardMentionAttrs {
  cardId: string;
  cardType: CardType;
  fallbackLabel: string;
}

export interface MentionPopupState {
  active: boolean;
  query: string;
  range: Range | null;
  rect: DOMRect | null;
}

export interface CardMentionSuggestionHandlers {
  onUpdate: (state: MentionPopupState) => void;
  onKeyDown: (props: SuggestionKeyDownProps) => boolean;
}

export interface CardMentionOptions {
  onCardClick?: (cardId: string) => void;
  suggestionHandlers?: CardMentionSuggestionHandlers;
}

export interface CardMentionStorage {
  onCardClick?: (cardId: string) => void;
}

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    cardMention: {
      insertCardMention: (attrs: CardMentionAttrs, range?: Range) => ReturnType;
    };
  }
}

export const CardMentionPluginKey = new PluginKey('cardMentionSuggestion');

export const CardMention = Node.create<CardMentionOptions, CardMentionStorage>({
  name: 'cardMention',
  group: 'inline',
  inline: true,
  selectable: true,
  atom: true,

  addOptions() {
    return {
      onCardClick: undefined,
      suggestionHandlers: undefined,
    };
  },

  addStorage() {
    return {
      onCardClick: this.options.onCardClick,
    };
  },

  addAttributes() {
    return {
      cardId: {
        default: null,
        parseHTML: (el) => el.getAttribute('data-card-id'),
        renderHTML: (attrs) => ({ 'data-card-id': attrs.cardId }),
      },
      cardType: {
        default: 'note',
        parseHTML: (el) => el.getAttribute('data-card-type') || 'note',
        renderHTML: (attrs) => ({ 'data-card-type': attrs.cardType }),
      },
      fallbackLabel: {
        default: 'Karta',
        parseHTML: (el) => el.getAttribute('data-fallback-label') || 'Karta',
        renderHTML: (attrs) => ({ 'data-fallback-label': attrs.fallbackLabel }),
      },
    };
  },

  parseHTML() {
    return [{ tag: 'span[data-type="card-mention"]' }];
  },

  renderHTML({ node, HTMLAttributes }) {
    return [
      'span',
      mergeAttributes(HTMLAttributes, { 'data-type': 'card-mention' }),
      `@${node.attrs.fallbackLabel ?? 'Karta'}`,
    ];
  },

  renderText({ node }) {
    return `@${node.attrs.fallbackLabel ?? 'Karta'}`;
  },

  addNodeView() {
    return ReactNodeViewRenderer(CardMentionNodeView);
  },

  addCommands() {
    return {
      insertCardMention:
        (attrs, range) =>
        ({ chain }) => {
          const content = [
            { type: this.name, attrs },
            { type: 'text', text: ' ' },
          ];
          if (range) {
            return chain().focus().insertContentAt(range, content).run();
          }
          return chain().focus().insertContent(content).run();
        },
    };
  },

  addProseMirrorPlugins() {
    const handlers = this.options.suggestionHandlers;
    if (!handlers) return [];

    return [
      Suggestion({
        editor: this.editor,
        pluginKey: CardMentionPluginKey,
        char: '@',
        allowSpaces: true,
        render: () => ({
          onStart: (props: SuggestionProps) => {
            handlers.onUpdate({
              active: true,
              query: props.query,
              range: props.range,
              rect: props.clientRect?.() ?? null,
            });
          },
          onUpdate: (props: SuggestionProps) => {
            handlers.onUpdate({
              active: true,
              query: props.query,
              range: props.range,
              rect: props.clientRect?.() ?? null,
            });
          },
          onKeyDown: (props: SuggestionKeyDownProps) => {
            if (props.event.key === 'Escape') {
              handlers.onUpdate({
                active: false,
                query: '',
                range: null,
                rect: null,
              });
              return true;
            }
            return handlers.onKeyDown(props);
          },
          onExit: () => {
            handlers.onUpdate({
              active: false,
              query: '',
              range: null,
              rect: null,
            });
          },
        }),
      }),
    ];
  },
});

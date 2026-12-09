import { Node, mergeAttributes } from '@tiptap/core';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    readAloud: {
      toggleReadAloud: () => ReturnType;
    };
  }
}

export const ReadAloudBlock = Node.create({
  name: 'readAloud',
  group: 'block',
  content: 'block+',
  defining: true,

  parseHTML() {
    return [{ tag: 'div[data-dm-block="read-aloud"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-dm-block': 'read-aloud',
        class: 'dm-read-aloud',
      }),
      0,
    ];
  },

  addCommands() {
    return {
      toggleReadAloud:
        () =>
        ({ commands }) => {
          return commands.toggleWrap(this.name);
        },
    };
  },
});

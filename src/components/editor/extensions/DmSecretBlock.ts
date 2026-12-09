import { Node, mergeAttributes } from '@tiptap/core';

declare module '@tiptap/core' {
  interface Commands<ReturnType> {
    dmSecret: {
      toggleDmSecret: () => ReturnType;
    };
  }
}

export const DmSecretBlock = Node.create({
  name: 'dmSecret',
  group: 'block',
  content: 'block+',
  defining: true,

  parseHTML() {
    return [{ tag: 'div[data-dm-block="dm-secret"]' }];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-dm-block': 'dm-secret',
        class: 'dm-secret-block',
      }),
      0,
    ];
  },

  addCommands() {
    return {
      toggleDmSecret:
        () =>
        ({ commands }) => {
          return commands.toggleWrap(this.name);
        },
    };
  },
});

import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';

const key = new PluginKey('emailFieldAutocomplete');

/**
 * Routes keydown events to the active inline `{{` autocomplete popup while it is open.
 */
export const FieldAutocompleteExtension = Extension.create({
  name: 'emailFieldAutocomplete',

  addOptions: () => ({
    onKeyDown: null,
  }),

  addProseMirrorPlugins() {
    const { onKeyDown } = this.options;
    return [
      new Plugin({
        key,
        props: {
          handleKeyDown: (_view, event) => Boolean(onKeyDown?.(event)),
        },
      }),
    ];
  },
});

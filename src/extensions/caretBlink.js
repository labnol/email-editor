import { Extension } from '@tiptap/core';
import { Plugin } from '@tiptap/pm/state';

// The @keyframes name in style.css
const BLINK = 'lee-caret';

/**
 * Keeps the caret solid while the writer types or moves it, as the native caret does. With caret-animation: manual
 * the blink is a CSS animation, so it restarts here; without the restart the caret could be faded mid-word.
 */
export const CaretBlink = Extension.create({
  name: 'emailCaretBlink',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        view: () => ({
          update(view, prevState) {
            if (view.state.selection.eq(prevState.selection) && view.state.doc.eq(prevState.doc)) return;
            view.dom.getAnimations().forEach((animation) => {
              if (animation.animationName === BLINK) animation.currentTime = 0;
            });
          },
        }),
      }),
    ];
  },
});

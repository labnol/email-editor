import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

const key = new PluginKey('emailUploadPlaceholder');

const widget = (src, block) => {
  const element = document.createElement('span');
  element.className = block ? 'lee-upload lee-upload-block' : 'lee-upload';
  element.setAttribute('contenteditable', 'false');
  element.setAttribute('aria-label', 'Uploading image');
  element.setAttribute('role', 'img');
  if (src) {
    const preview = document.createElement('img');
    preview.src = src;
    preview.alt = '';
    element.append(preview);
  }
  const spinner = document.createElement('span');
  spinner.className = 'lee-upload-spinner';
  element.append(spinner);
  return element;
};

// side 1: an image inserted at this spot goes before later placeholders there, so several keep their order
const placeholder = ({ id, pos, src, block }) =>
  Decoration.widget(pos, () => widget(src, block), { id, src, side: 1, key: `${id.key}-${block}` });

/**
 * Shows a faded preview with a spinner where an uploading image will go. It is a decoration, not part of the
 * document, so it never reaches onChange or the undo history, and its position moves with edits around it.
 */
export const UploadPlaceholder = Extension.create({
  name: 'emailUploadPlaceholder',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key,
        state: {
          init: () => DecorationSet.empty,
          apply(tr, set) {
            let next = set.map(tr.mapping, tr.doc);
            const action = tr.getMeta(key);
            if (action?.add) {
              next = next.add(tr.doc, [placeholder(action.add)]);
            } else if (action?.move) {
              const { id, pos } = action.move;
              const found = next.find(undefined, undefined, (spec) => spec.id === id);
              // Read before remove(), which sets the entries of the array it is given to null
              const spec = found[0]?.spec;
              if (spec) next = next.remove(found).add(tr.doc, [placeholder({ ...spec, pos, block: false })]);
            } else if (action?.remove) {
              next = next.remove(next.find(undefined, undefined, (spec) => spec.id === action.remove.id));
            }
            return next;
          },
        },
        props: {
          decorations(state) {
            return this.getState(state);
          },
        },
      }),
    ];
  },
});

let counter = 0;

/**
 * Show a placeholder at a position.
 * @param {import('@tiptap/core').Editor} editor
 * @param {number} pos
 * @param {string} [src] A preview, such as an object URL for the file
 * @param {boolean} [block] Drawn on a line of its own, where an image that gets its own paragraph will go
 * @returns {object} An id for findPlaceholder and removePlaceholder
 */
export const addPlaceholder = (editor, pos, src, block = false) => {
  counter += 1;
  const id = { key: counter };
  editor.view.dispatch(editor.state.tr.setMeta(key, { add: { id, pos, src, block } }));
  return id;
};

/**
 * Move a placeholder, drawn in the line, for example to just after an image that arrived before it.
 * @param {import('@tiptap/core').Editor} editor
 * @param {object} id
 * @param {number} pos
 */
export const movePlaceholder = (editor, id, pos) => {
  editor.view.dispatch(editor.state.tr.setMeta(key, { move: { id, pos } }));
};

/**
 * Where a placeholder is now, after any edits since it was added, or null when it is gone.
 * @param {import('@tiptap/core').Editor} editor
 * @param {object} id
 */
export const findPlaceholder = (editor, id) => {
  const found = key.getState(editor.state)?.find(undefined, undefined, (spec) => spec.id === id);
  return found?.length ? found[0].from : null;
};

/**
 * @param {import('@tiptap/core').Editor} editor
 * @param {object} id
 */
export const removePlaceholder = (editor, id) => {
  editor.view.dispatch(editor.state.tr.setMeta(key, { remove: { id } }));
};

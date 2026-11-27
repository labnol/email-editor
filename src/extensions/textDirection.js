import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';

import { detectDirection } from '../helpers/direction';

const TEXT_BLOCKS = ['paragraph', 'heading'];
const CONTAINERS = ['blockquote', 'bulletList', 'orderedList', 'table'];
const DIRECTIONS = ['ltr', 'rtl'];

const validDirection = (value) => (DIRECTIONS.includes(value) ? value : null);

/**
 * The dir attribute to write for a direction. In a left-to-right editor, left-to-right blocks get none, so ordinary
 * emails stay free of dir attributes. In a right-to-left editor every block says which way it runs, because the
 * email has no wrapper element to inherit a direction from.
 * @param {'ltr' | 'rtl'} direction
 * @param {'ltr' | 'rtl'} base The editor's direction
 */
const attributeFor = (direction, base) => (direction === 'ltr' && base === 'ltr' ? null : direction);

/**
 * Text direction per block, so Arabic, Hebrew, Persian and Urdu paragraphs run right to left in the email.
 *
 * Each paragraph and heading takes its direction from its first letter (merge fields skipped), unless the writer
 * picked one with setDirection. Lists, quotes and tables follow their first paragraph, so bullets, the quote bar and a table's first column sit on
 * the right side. Blocks with no letters take the editor's own direction.
 *
 * The attributes are `dir`, written to the HTML, and `dirAuto`, kept only in the editor: false once the writer has
 * chosen a direction. HTML loaded with a dir that matches its text is treated as automatic, so editing it later
 * still follows the text.
 */
export const TextDirection = Extension.create({
  name: 'emailTextDirection',

  addOptions() {
    return { direction: 'ltr' };
  },

  addGlobalAttributes() {
    return [
      {
        types: [...TEXT_BLOCKS, ...CONTAINERS],
        attributes: {
          dir: {
            default: null,
            parseHTML: (element) => validDirection(element.getAttribute('dir')),
            renderHTML: ({ dir }) => (dir ? { dir } : {}),
          },
          dirAuto: {
            default: true,
            rendered: false,
            parseHTML: (element) => {
              const dir = validDirection(element.getAttribute('dir'));
              if (!dir) return true;
              const detected = detectDirection(element.textContent);
              return detected === null || detected === dir;
            },
          },
        },
      },
    ];
  },

  addCommands() {
    return {
      /**
       * Set the direction of the blocks in the selection: 'auto' follows the text again.
       * @param {'auto' | 'ltr' | 'rtl'} mode
       */
      setDirection:
        (mode) =>
        ({ tr, state, dispatch }) => {
          const { from, to } = state.selection;
          const base = this.options.direction;
          if (dispatch) {
            state.doc.nodesBetween(from, to, (node, pos) => {
              if (!TEXT_BLOCKS.includes(node.type.name) && !CONTAINERS.includes(node.type.name)) return;
              const attrs =
                mode === 'auto' ? { dirAuto: true } : { dirAuto: false, dir: attributeFor(mode, base) ?? mode };
              tr.setNodeMarkup(pos, undefined, { ...node.attrs, ...attrs });
            });
          }
          return true;
        },
    };
  },

  addProseMirrorPlugins() {
    const base = this.options.direction;

    const effective = (node) => node.attrs.dir ?? base;

    return [
      new Plugin({
        key: new PluginKey('emailTextDirection'),
        appendTransaction: (transactions, _oldState, newState) => {
          if (!transactions.some((transaction) => transaction.docChanged)) return null;
          const { tr } = newState;

          // Paragraphs and headings follow their own text
          newState.doc.descendants((node, pos) => {
            if (!TEXT_BLOCKS.includes(node.type.name) || node.attrs.dirAuto === false) return;
            const direction = detectDirection(node.textContent) ?? base;
            const dir = attributeFor(direction, base);
            if (dir !== node.attrs.dir) tr.setNodeMarkup(pos, undefined, { ...node.attrs, dir });
          });

          // Lists and quotes follow their first paragraph, innermost first
          const containers = [];
          tr.doc.descendants((node, pos) => {
            if (CONTAINERS.includes(node.type.name) && node.attrs.dirAuto !== false) containers.push({ pos });
          });
          containers.reverse().forEach(({ pos }) => {
            const node = tr.doc.nodeAt(pos);
            let first = null;
            node.descendants((child) => {
              if (first) return false;
              if (child.isTextblock) first = child;
              return !first;
            });
            const dir = attributeFor(first ? effective(first) : base, base);
            if (dir !== node.attrs.dir) tr.setNodeMarkup(pos, undefined, { ...node.attrs, dir });
          });

          return tr.docChanged ? tr : null;
        },
      }),
    ];
  },
});

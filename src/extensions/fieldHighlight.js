import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';

const key = new PluginKey('emailFieldHighlight');

// The attribute holding an amber chip's tooltip; the editor shows it like the toolbar's
export const FIELD_TIP = 'data-field-tip';
const UNKNOWN_FIELD_TIP = 'Field not found';

// {{Field}} and <<Field>>, on one line
const FIELD = /\{\{[^{}\n]+\}\}|<<[^<>\n]+>>/g;

// Stands in for images and line breaks, so a field cannot run across them
const OBJECT = '￼';

/**
 * Every merge field in the document, as positions.
 * @param {import('@tiptap/pm/model').Node} doc
 * @returns {{ from: number, to: number, text: string }[]}
 */
export const fieldRanges = (doc) => {
  const ranges = [];
  doc.descendants((block, blockPos) => {
    if (!block.isTextblock) return true;
    let text = '';
    const starts = [];
    block.forEach((child, offset) => {
      starts.push({ at: text.length, pos: blockPos + 1 + offset });
      text += child.isText ? child.text : OBJECT;
    });
    const toPos = (index) => {
      let start = starts[0];
      for (const entry of starts) {
        if (entry.at > index) break;
        start = entry;
      }
      return start.pos + (index - start.at);
    };
    for (const match of text.matchAll(FIELD)) {
      if (match[0].includes(OBJECT)) continue;
      ranges.push({
        from: toPos(match.index),
        to: toPos(match.index + match[0].length - 1) + 1,
        text: match[0],
      });
    }
    return false;
  });
  return ranges;
};

// Names are compared without case or outer spaces, as merge tools match them: a false warning is worse than none
const toKey = (name) => name.trim().toLowerCase();

// {{Embed …}} is not a column: add-ons that support it put a file, page or image in its place when sending
const EMBED = /^\s*embed\s/i;

const isKnown = (known, name) => EMBED.test(name) || known.has(toKey(name));

/**
 * The names of the fields in the document that are not among the known ones, each once, as they were written.
 * @param {import('@tiptap/pm/model').Node} doc
 * @param {string[] | undefined} names The known fields. Without them, or with none, no field is unknown.
 * @returns {string[]}
 */
export const unknownFields = (doc, names) => {
  if (!names?.length) return [];
  const known = new Set(names.map(toKey));
  const found = fieldRanges(doc)
    .map(({ text }) => text.slice(2, -2).trim())
    .filter((name) => !isKnown(known, name));
  return [...new Set(found)];
};

/**
 * Decorations for every merge field in the document.
 * @param {import('@tiptap/pm/model').Node} doc
 * @param {string[] | undefined} names The known fields. Without them, or with none, no field is marked unknown.
 */
const findFields = (doc, names) => {
  const known = names?.length ? new Set(names.map(toKey)) : null;
  const decorations = [];
  for (const { from, to, text } of fieldRanges(doc)) {
    const unknown = known && !isKnown(known, text.slice(2, -2));
    const token = (classes) => ({ class: `lee-token ${classes}${unknown ? ' lee-token-unknown' : ''}` });
    // On the name only: a tooltip on each piece would jump as the pointer crosses the chip
    const tip = unknown ? { [FIELD_TIP]: UNKNOWN_FIELD_TIP } : {};
    // Touching pieces drawn as one chip: the opening braces, the name and the closing braces.
    // Separate pieces let a theme quieten the braces without splitting the chip into boxes.
    // The last character is a piece of its own, the chip's end: see .lee-token-end for why.
    const mark = text.startsWith('<') ? 0 : 2;
    if (mark) {
      decorations.push(Decoration.inline(from, from + mark, token('lee-token-start lee-token-mark')));
      decorations.push(
        Decoration.inline(from + mark, to - mark, { ...token('lee-token-middle'), 'data-field': text, ...tip })
      );
      decorations.push(Decoration.inline(to - mark, to - 1, token('lee-token-mark')));
      decorations.push(Decoration.inline(to - 1, to, token('lee-token-end lee-token-mark')));
    } else {
      decorations.push(Decoration.inline(from, to - 1, { ...token('lee-token-start'), 'data-field': text, ...tip }));
      decorations.push(Decoration.inline(to - 1, to, token('lee-token-end')));
    }
  }
  return DecorationSet.create(doc, decorations);
};

/**
 * Mark fields again, after the list of known fields changed.
 * @param {import('@tiptap/core').Editor} editor
 */
export const refreshFieldHighlight = (editor) => editor.view.dispatch(editor.state.tr.setMeta(key, true));

/**
 * Highlights {{merge fields}} in the editor so writers can tell them from text, and marks the ones that are not in
 * the known fields. Only the editor shows it: the highlight is a decoration, so the HTML the editor writes is unchanged.
 */
export const FieldHighlight = Extension.create({
  name: 'emailFieldHighlight',

  addProseMirrorPlugins() {
    const getFieldNames = () => this.options.getFieldNames?.();
    return [
      new Plugin({
        key,
        state: {
          init: (_config, state) => findFields(state.doc, getFieldNames()),
          apply: (tr, set) => (tr.docChanged || tr.getMeta(key) ? findFields(tr.doc, getFieldNames()) : set),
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

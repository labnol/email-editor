import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { AddMarkStep, RemoveMarkStep } from '@tiptap/pm/transform';

import { fieldRanges } from './fieldHighlight';

/**
 * The marks on each piece of text in a range.
 * @param {import('@tiptap/pm/model').Node} doc
 */
const marksIn = (doc, from, to) => {
  const pieces = [];
  doc.nodesBetween(from, to, (node) => {
    if (node.isText) pieces.push(node.marks);
  });
  return pieces;
};

/**
 * Keeps each {{merge field}} formatted as one piece. Formatting on part of a field is lost when the field fills in,
 * and formatting that crosses a field's edge leaves a tag open in the merged email, so a mark added to part of a
 * field is added to all of it, and a mark removed from part of it is removed from all of it.
 */
export const FieldFormatting = Extension.create({
  name: 'emailFieldFormatting',

  addProseMirrorPlugins() {
    return [
      new Plugin({
        key: new PluginKey('emailFieldFormatting'),
        appendTransaction: (transactions, _oldState, newState) => {
          if (!transactions.some((transaction) => transaction.docChanged)) return null;

          // What this change did to each kind of mark, so a removal is not undone by spreading the mark back
          const added = new Map();
          const removed = new Set();
          for (const transaction of transactions) {
            for (const step of transaction.steps) {
              if (step instanceof AddMarkStep) added.set(step.mark.type, step.mark);
              if (step instanceof RemoveMarkStep) removed.add(step.mark.type);
            }
          }

          const { tr } = newState;
          for (const { from, to } of fieldRanges(newState.doc)) {
            const pieces = marksIn(tr.doc, from, to);
            const types = new Set(pieces.flat().map((mark) => mark.type));
            // A kind of mark is uneven when the pieces disagree: some have it and some do not, or attributes differ
            const uneven = [...types].filter((type) => {
              const keys = pieces.map((marks) => {
                const mark = marks.find((candidate) => candidate.type === type);
                return mark ? JSON.stringify(mark.attrs) : '';
              });
              return new Set(keys).size > 1;
            });
            const all = pieces.flat();
            for (const type of uneven) {
              if (removed.has(type) && !added.has(type)) {
                tr.removeMark(from, to, type);
              } else {
                tr.addMark(from, to, added.get(type) ?? all.find((mark) => mark.type === type));
              }
            }
          }
          return tr.docChanged ? tr : null;
        },
      }),
    ];
  },
});

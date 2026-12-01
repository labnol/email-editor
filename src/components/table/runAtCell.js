import { Selection } from '@tiptap/pm/state';
import { findTable, TableMap } from '@tiptap/pm/tables';

/** The position inside a <td> or <th> element. */
export const cellPosition = (editor, cell) => editor.view.posAtDOM(cell, 0);

/** The position inside the bottom-right cell of the cell's table, where rows and columns are appended. */
export const lastCellPosition = (editor, cell) => {
  const { start, node } = findTable(editor.state.doc.resolve(cellPosition(editor, cell)));
  return start + TableMap.get(node).map.at(-1) + 1;
};

/** Table commands act on the selection, so the cursor is put at `position` first. */
export const runAtCell = (editor, position, command) => {
  const chain = editor
    .chain()
    .focus()
    .command(({ tr }) => {
      tr.setSelection(Selection.near(tr.doc.resolve(position)));
      return true;
    });
  command(chain).run();
};

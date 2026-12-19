const BAR = { GAP: 2, SIZE: 10 }; // px; stays in the gap above the next line, and in the editor's side padding

/** `box` cut to what shows inside `view`, or null when none of it does. */
const clip = (box, view) => {
  const left = Math.max(box.left, view.left);
  const top = Math.max(box.top, view.top);
  const width = Math.min(box.left + box.width, view.left + view.width) - left;
  const height = Math.min(box.top + box.height, view.top + view.height) - top;
  return width > 0 && height > 0 ? { left, top, width, height } : null;
};

/**
 * Where the grips and + bars go for a cell, relative to the editor's root. One that is scrolled out of view is null.
 * @param {HTMLTableCellElement} cell
 * @param {HTMLElement} root
 */
export const measureCell = (cell, root) => {
  const origin = root.getBoundingClientRect();
  const relative = (element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return { left: left - origin.left, top: top - origin.top, width, height };
  };
  const table = cell.closest('table');
  const cellBox = relative(cell);
  const tableBox = relative(table);
  const view = relative(root.querySelector('.lee-scroll'));
  const rtl = getComputedStyle(table).direction === 'rtl';
  const right = tableBox.left + tableBox.width;
  const bottom = tableBox.top + tableBox.height;
  // A column menu opens towards the middle of the editor, so it isn't cut off at a side
  const pastHalf = cellBox.left + cellBox.width / 2 > origin.width / 2;
  const rtlEditor = getComputedStyle(root).direction === 'rtl';
  const visible = (point) => (clip({ left: point.x, top: point.y, width: 1, height: 1 }, view) ? point : null);

  return {
    cell,
    rtl,
    columnAlign: pastHalf === rtlEditor ? 'start' : 'end',
    firstRow: cell.parentElement === table.rows[0],
    headerRow: table.rows[0].cells[0]?.tagName === 'TH',
    fullWidth: table.style.width === '100%',
    columnGrip: visible({ x: cellBox.left + cellBox.width / 2, y: tableBox.top }),
    rowGrip: visible({ x: rtl ? right : tableBox.left, y: cellBox.top + cellBox.height / 2 }),
    rowBar: clip({ left: tableBox.left, top: bottom + BAR.GAP, width: tableBox.width, height: BAR.SIZE }, view),
    columnBar: clip(
      {
        left: rtl ? tableBox.left - BAR.GAP - BAR.SIZE : right + BAR.GAP,
        top: tableBox.top,
        width: BAR.SIZE,
        height: tableBox.height,
      },
      view
    ),
  };
};

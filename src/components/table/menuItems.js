import {
  AddColumnLeftIcon,
  AddColumnRightIcon,
  AddRowAboveIcon,
  AddRowBelowIcon,
  DeleteColumnIcon,
  DeleteIcon,
  DeleteRowIcon,
  FullWidthIcon,
  HeaderRowIcon,
} from '../icons';

const DELETE_TABLE = { label: 'Delete table', Icon: DeleteIcon, danger: true, command: (c) => c.deleteTable() };

// In both menus, like Delete table: it is the whole table's setting
const fullWidthItem = (fullWidth) => ({
  label: 'Full width',
  Icon: FullWidthIcon,
  checked: fullWidth,
  command: (c) => c.updateAttributes('table', { fullWidth: !fullWidth }),
});

export const rowItems = ({ firstRow, headerRow, fullWidth }) => [
  { label: 'Add row above', Icon: AddRowAboveIcon, command: (c) => c.addRowBefore() },
  { label: 'Add row below', Icon: AddRowBelowIcon, command: (c) => c.addRowAfter() },
  ...(firstRow
    ? [{ label: 'Header row', Icon: HeaderRowIcon, checked: headerRow, command: (c) => c.toggleHeaderRow() }]
    : []),
  { label: 'Delete row', Icon: DeleteRowIcon, command: (c) => c.deleteRow() },
  fullWidthItem(fullWidth),
  DELETE_TABLE,
];

export const columnItems = ({ rtl, fullWidth }) => {
  // Left and right follow what the writer sees: in a right-to-left table, the column "before" is on the right
  const before = (c) => c.addColumnBefore();
  const after = (c) => c.addColumnAfter();
  return [
    { label: 'Add column left', Icon: AddColumnLeftIcon, command: rtl ? after : before },
    { label: 'Add column right', Icon: AddColumnRightIcon, command: rtl ? before : after },
    { label: 'Delete column', Icon: DeleteColumnIcon, command: (c) => c.deleteColumn() },
    fullWidthItem(fullWidth),
    DELETE_TABLE,
  ];
};

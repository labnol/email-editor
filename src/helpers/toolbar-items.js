// Toolbar item ids, in display order and groups. 'spacer' pushes the groups after it to the right-hand end,
// and 'more' is a menu of MORE_ITEMS.
export const DEFAULT_TOOLBAR = [
  ['undo', 'redo'],
  ['heading'],
  ['bold', 'italic', 'underline'],
  ['color', 'backgroundColor'],
  ['bulletList', 'orderedList', 'align', 'more'],
  ['spacer'],
  ['link', 'image', 'table'],
];

// What the 'more' menu holds
export const MORE_ITEMS = ['hardBreak', 'strike', 'blockquote', 'horizontalRule', 'codeBlock', 'clear'];

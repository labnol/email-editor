// Toolbar item ids, in display order and groups. 'more' is a menu of MORE_ITEMS.
export const DEFAULT_TOOLBAR = [
  ['undo', 'redo'],
  ['size'],
  ['bold', 'italic', 'underline', 'color', 'clear'],
  ['align', 'bulletList', 'orderedList'],
  ['link', 'image', 'table', 'more'],
];

// What the 'more' menu holds, in groups split by a line. Blocks come first, so Button is at the top.
export const MORE_ITEMS = [
  ['button', 'horizontalRule', 'blockquote', 'codeBlock'],
  ['strike', 'hardBreak'],
];

// Toolbar item ids, in display order and groups. 'more' is a menu of MORE_ITEMS.
export const DEFAULT_TOOLBAR = [
  ['undo', 'redo'],
  ['bold', 'italic', 'underline', 'color', 'clear'],
  ['align', 'bulletList', 'orderedList'],
  ['link', 'image'],
  // Used less often, so last: in a narrow toolbar they are the first to wrap
  ['font', 'size', 'more'],
];

// What the 'more' menu holds, in groups split by a line. Blocks come first, so Button is at the top.
export const MORE_ITEMS = [
  ['button', 'table', 'horizontalRule', 'blockquote', 'codeBlock'],
  ['strike', 'hardBreak'],
];

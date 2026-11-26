// Toolbar item ids, in display order and groups. 'spacer' pushes the groups after it to the right-hand end,
// and 'more' is a menu of MORE_ITEMS.
export const DEFAULT_TOOLBAR = [
  ['undo', 'redo'],
  ['heading'],
  ['bold', 'italic', 'underline'],
  ['color', 'backgroundColor'],
  ['bulletList', 'orderedList', 'align', 'more'],
  ['spacer'],
  ['link', 'image'],
];

// Markdown has no colours, underline, alignment or text direction
export const DEFAULT_MARKDOWN_TOOLBAR = [
  ['undo', 'redo'],
  ['heading'],
  ['bold', 'italic'],
  ['bulletList', 'orderedList', 'more'],
  ['spacer'],
  ['link', 'image'],
];

// What the 'more' menu holds
export const MORE_ITEMS = ['hardBreak', 'strike', 'blockquote', 'codeBlock', 'table', 'clear'];

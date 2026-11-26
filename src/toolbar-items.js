// Toolbar item ids, in display order and groups. 'spacer' pushes the groups after it to the right-hand end,
// and 'more' is a menu of the items in MORE_ITEMS (or the editor's moreItems prop).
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

// What the 'more' menu holds by default
export const DEFAULT_MORE_ITEMS = ['hardBreak', 'strike', 'blockquote', 'codeBlock', 'clear'];

// Items the 'more' menu can show
export const MORE_MENU_ITEMS = ['hardBreak', 'blockquote', 'codeBlock', 'strike', 'underline', 'rtl', 'clear'];

// Every toolbar item id; 'rtl' is also inside the 'align' menu
export const TOOLBAR_ITEMS = [
  ...new Set([...DEFAULT_TOOLBAR.flat(), 'hardBreak', 'strike', 'blockquote', 'rtl', 'codeBlock', 'clear']),
];

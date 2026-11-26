// Toolbar item ids, in display order and groups. 'spacer' pushes the groups after it to the right-hand end.
export const DEFAULT_TOOLBAR = [
  ['undo', 'redo'],
  ['heading'],
  ['bold', 'italic', 'underline', 'strike'],
  ['color', 'backgroundColor'],
  ['bulletList', 'orderedList', 'align'],
  ['blockquote', 'clear'],
  ['spacer'],
  ['link', 'image'],
];

// Markdown has no colours, underline, alignment or text direction
export const DEFAULT_MARKDOWN_TOOLBAR = [
  ['undo', 'redo'],
  ['heading'],
  ['bold', 'italic', 'strike'],
  ['bulletList', 'orderedList'],
  ['blockquote', 'clear'],
  ['spacer'],
  ['link', 'image'],
];

// Items that are not in the default toolbar but can be added: 'rtl' (also inside the 'align' menu) and 'codeBlock'
export const TOOLBAR_ITEMS = [...new Set([...DEFAULT_TOOLBAR.flat(), 'rtl', 'codeBlock'])];

// Toolbar item ids, in display order and groups.
export const DEFAULT_TOOLBAR = [
  ['undo', 'redo'],
  ['heading'],
  ['bold', 'italic', 'underline', 'strike'],
  ['color', 'backgroundColor'],
  ['bulletList', 'orderedList', 'align'],
  ['blockquote', 'codeBlock'],
  ['link', 'image', 'clear'],
];

// Markdown has no colours, underline, alignment or text direction
export const DEFAULT_MARKDOWN_TOOLBAR = [
  ['undo', 'redo'],
  ['heading'],
  ['bold', 'italic', 'strike'],
  ['bulletList', 'orderedList'],
  ['blockquote', 'codeBlock'],
  ['link', 'image', 'clear'],
];

// 'rtl' is also offered inside the 'align' menu, so it is not in the default toolbar
export const TOOLBAR_ITEMS = [...new Set([...DEFAULT_TOOLBAR.flat(), 'rtl'])];

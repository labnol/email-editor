// Toolbar item ids, in display order and groups.
export const DEFAULT_TOOLBAR = [
  ['heading'],
  ['bold', 'italic', 'underline', 'strike'],
  ['color', 'backgroundColor'],
  ['link', 'image'],
  ['blockquote', 'codeBlock'],
  ['orderedList', 'bulletList'],
  ['align', 'rtl'],
  ['clear'],
  ['undo', 'redo'],
];

// Markdown has no colours, underline, alignment or text direction
export const DEFAULT_MARKDOWN_TOOLBAR = [
  ['heading'],
  ['bold', 'italic', 'strike'],
  ['link', 'image'],
  ['blockquote', 'codeBlock'],
  ['orderedList', 'bulletList'],
  ['clear'],
  ['undo', 'redo'],
];

export const TOOLBAR_ITEMS = [...new Set(DEFAULT_TOOLBAR.flat())];

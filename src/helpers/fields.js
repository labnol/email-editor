/**
 * @param {string | { label: string, value?: string, group?: string }} field
 * @returns {{ label: string, value: string, group?: string }}
 */
export const toField = (field) =>
  typeof field === 'string'
    ? { label: field, value: field }
    : { label: field.label, value: field.value ?? field.label, group: field.group };

/**
 * Filter normalized fields by case-insensitive substring match on label or value.
 * @param {{ label: string, value: string }[]} fields
 * @param {string} query
 */
export const filterFields = (fields, query) => {
  const term = String(query ?? '')
    .trim()
    .toLowerCase();
  if (!term) return fields;
  return fields.filter(({ label, value }) => label.toLowerCase().includes(term) || value.toLowerCase().includes(term));
};

// Matches an unclosed {{query at the end of text before the caret (no braces, newlines or inline objects inside)
const OPEN_FIELD = /\{\{([^{}\n\uFFFC]*)$/;
const CLOSED_AHEAD = /^[^{}\n\uFFFC]*\}\}/;

/**
 * Detect an open `{{query` at the caret for inline merge-field autocomplete.
 * Returns null when the caret is inside an already-closed `{{...}}` field.
 * @param {string} beforeText Text in the current block before the caret (with `\uFFFC` for inline atoms)
 * @param {string} afterText Text in the current block after the caret
 * @returns {{ query: string, matchLength: number } | null}
 */
export const findFieldQuery = (beforeText, afterText = '') => {
  const match = String(beforeText ?? '').match(OPEN_FIELD);
  if (!match) return null;
  if (CLOSED_AHEAD.test(String(afterText ?? ''))) return null;
  return { query: match[1], matchLength: match[0].length };
};

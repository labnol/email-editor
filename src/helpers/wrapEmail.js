// The editor's own text, from style.css. Without it an email client uses its default: Gmail shows 13px Arial, where
// Small and Normal look the same, and Outlook shows Times New Roman.
const BODY_STYLE = [
  "font-family: -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  'font-size: 15px',
  'line-height: 1.6',
].join('; ');

/**
 * Wrap an email body in the editor's font, size and line height, so the inbox shows it as it was written.
 * Call it when the email is sent, on the merged HTML; keep storing what onChange sends.
 * @param {string | null | undefined} html
 * @returns {string} An empty string for an empty body
 */
export const wrapEmail = (html) => (html ? `<div style="${BODY_STYLE};">${html}</div>` : '');

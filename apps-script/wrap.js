/* Wraps an email body in the editor's font, size and line height, as wrapEmail() does in the package, which Apps
 * Script can't import. The saved HTML sets no font, so without it Gmail shows the email at 13px, where Small and
 * Normal text look the same, and Outlook shows it in Times New Roman. */

const EMAIL_BODY_STYLE = [
  "font-family: -apple-system, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
  'font-size: 15px',
  'line-height: 1.6',
].join('; ');

/**
 * Call it from your own send code on the merged HTML, not on the HTML you store. The name ends in "_", so the page
 * can't call it.
 * @param {string} html The email body, with its fields filled in
 */
function wrapEmail_(html) {
  if (!html) return '';
  return `<div style="${EMAIL_BODY_STYLE};">${html}</div>`;
}

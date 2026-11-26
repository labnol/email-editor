/**
 * HTML going into and coming out of the editor.
 *
 * The editor parses HTML with the browser's DOMParser and serializes its own document,
 * so these fix the few places where that round trip would change what an email shows.
 */

// <<First Name>> would be parsed as an unknown <First Name> tag and dropped, so pass angle markers as text
const ANGLE_MARKER = /<<([^<>]+)>>/g;

/**
 * Prepare stored HTML for the editor.
 * @param {string | null | undefined} html
 * @returns {string}
 */
export const normalizeInput = (html) => {
  if (!html) return '';
  return String(html).replace(ANGLE_MARKER, '&lt;&lt;$1&gt;&gt;');
};

/**
 * True when the HTML holds no text and no image.
 * @param {string | null | undefined} html
 * @returns {boolean}
 */
export const isEmptyHtml = (html) => {
  if (!html) return true;
  const value = String(html);
  if (/<img\b/i.test(value)) return false;
  return (
    value
      .replace(/<br\s*\/?>/gi, '')
      .replace(/<\/?(p|h[1-6]|div|span)\b[^>]*>/gi, '')
      .replace(/&nbsp;/g, '')
      .trim() === ''
  );
};

/**
 * Turn the editor's HTML into email-safe HTML.
 * - Empty paragraphs and headings get a <br>, or email clients collapse them and blank lines disappear.
 * - A single &nbsp; becomes a space so lines can wrap. Runs of &nbsp; and one at the end of a block are kept,
 *   because a plain space there would collapse.
 * - An editor with no text returns an empty string instead of "<p></p>".
 * @param {string | null | undefined} html
 * @returns {string}
 */
export const normalizeOutput = (html) => {
  if (!html) return '';
  const output = String(html)
    .replace(/<(p|h[1-6])([^>]*)><\/\1>/g, '<$1$2><br></$1>')
    .replace(/(?<!&nbsp;)&nbsp;(?!&nbsp;|$|<\/(?:p|h[1-6]|li|blockquote|pre)>)/g, ' ');
  return isEmptyHtml(output) ? '' : output;
};

/**
 * The text to insert for a merge field.
 * @param {string} marker A column name such as "First Name", with or without braces
 * @returns {string}
 */
export const markerText = (marker) => {
  const name = String(marker ?? '')
    .replace(/^\s*\{\{\s*|\s*\}\}\s*$/g, '')
    .trim();
  return name ? `{{${name}}}` : '';
};

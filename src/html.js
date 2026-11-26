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
 * Merge two attribute strings, joining their style attributes.
 * @param {string} outer Attributes of the <li>, with a leading space or empty
 * @param {string} inner Attributes of the <p>, with a leading space or empty
 */
const mergeAttributes = (outer, inner) => {
  const attributes = new Map();
  const styles = [];
  for (const attrs of [outer, inner]) {
    for (const [, name, value] of attrs.matchAll(/\s([\w-]+)="([^"]*)"/g)) {
      if (name === 'style') styles.push(value);
      else attributes.set(name, value);
    }
  }
  if (styles.length) attributes.set('style', styles.join(' '));
  return [...attributes].map(([name, value]) => ` ${name}="${value}"`).join('');
};

// A list item's text sits in a <p>; the first one, when followed by the end of the item or a nested list
const LIST_ITEM_PARAGRAPH = /<li([^>]*)><p([^>]*)>((?:(?!<\/p>)[\s\S])*)<\/p>(?=<\/li>|<ul|<ol)/g;

/**
 * Turn the editor's HTML into email-safe HTML.
 * - Empty paragraphs and headings get a <br>, or email clients collapse them and blank lines disappear.
 * - A single &nbsp; becomes a space so lines can wrap. Runs of &nbsp; and one at the end of a block are kept,
 *   because a plain space there would collapse.
 * - The <p> inside each list item is removed, or Gmail and other clients give every item paragraph margins.
 *   Its alignment and direction move to the <li>.
 * - Empty paragraphs at the end are removed, so the email does not end in blank lines.
 * - An editor with no text returns an empty string instead of "<p></p>".
 * @param {string | null | undefined} html
 * @returns {string}
 */
export const normalizeOutput = (html) => {
  if (!html) return '';
  const output = String(html)
    .replace(/<(p|h[1-6])([^>]*)><\/\1>/g, '<$1$2><br></$1>')
    .replace(LIST_ITEM_PARAGRAPH, (_match, li, para, text) => `<li${mergeAttributes(li, para)}>${text}`)
    // The editor keeps an empty paragraph after a final list, quote or code block; it would be a blank line in the email
    .replace(/(?:<p[^>]*><br><\/p>)+$/, '')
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

const DATA_IMAGE_HTML = /<img\b[^>]*\ssrc\s*=\s*["']?\s*data:[^>]*>/gi;
const DATA_IMAGE_MARKDOWN = /!\[[^\]]*\]\(\s*<?data:[^)]*\)/gi;

/**
 * Remove base64 data: images, which email clients block, from stored HTML or Markdown.
 * @param {string} value
 * @param {'html' | 'markdown'} [format='html']
 */
export const removeDataImages = (value, format = 'html') =>
  String(value ?? '').replace(format === 'markdown' ? DATA_IMAGE_MARKDOWN : DATA_IMAGE_HTML, '');

/** True when stored HTML or Markdown may hold a base64 image. */
export const hasDataImage = (value) => /data:image\//i.test(String(value ?? ''));

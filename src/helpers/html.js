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
 * True when the HTML holds no text and no image: only line breaks, spaces, &nbsp; and empty tags such as <p>,
 * <strong>, an empty list item, quote or table. Saved as an empty string, so an email with nothing in it is ''.
 * @param {string | null | undefined} html
 * @returns {boolean}
 */
export const isEmptyHtml = (html) => {
  if (!html) return true;
  const value = String(html);
  if (/<img\b/i.test(value)) return false;
  return (
    value
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;|&#160;|&#xa0;/gi, '')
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

// A table cell's text sits in a <p>; when it is the cell's only paragraph
const CELL_PARAGRAPH = /<(td|th)([^>]*)><p([^>]*)>((?:(?!<\/p>)[\s\S])*)<\/p><\/\1>/g;

// The editor's spacing, from style.css. Email clients give these tags bigger margins of their own, so a blank line
// between paragraphs would look like three. A quote has no indent in the editor, only its border.
const BLOCK_STYLE = {
  P: 'margin: 0;',
  HEADING: 'margin: 0.5em 0 0.25em;',
  LIST: 'margin: 0.25em 0;',
  QUOTE: 'margin: 0.25em 0; padding-left: 12px; border-left: 3px solid #d4d4d4; color: #525252;',
};

const BLOCK_TAG = /<(p|h[1-6]|ul|ol|blockquote)\b([^>]*)>/g;

const blockStyle = (tag, attrs) => {
  if (tag === 'p') return BLOCK_STYLE.P;
  if (tag === 'ul' || tag === 'ol') return BLOCK_STYLE.LIST;
  if (tag !== 'blockquote') return BLOCK_STYLE.HEADING;
  return /\sdir="rtl"/.test(attrs) ? BLOCK_STYLE.QUOTE.replaceAll('left', 'right') : BLOCK_STYLE.QUOTE;
};

const withBlockStyle = (match, tag, attrs) => {
  // Already spaced: HTML this function wrote before, which must come out the same so the editor sees no change
  if (/\sstyle="[^"]*margin/.test(attrs)) return match;
  const style = blockStyle(tag, attrs);
  if (!/\sstyle="/.test(attrs)) return `<${tag}${attrs} style="${style}">`;
  return `<${tag}${attrs.replace(/\sstyle="/, ` style="${style} `)}>`;
};

/**
 * Turn the editor's HTML into email-safe HTML.
 * - Empty paragraphs and headings get a <br>, or email clients collapse them and blank lines disappear.
 * - A single &nbsp; becomes a space so lines can wrap. Runs of &nbsp; and one at the end of a block are kept,
 *   because a plain space there would collapse.
 * - The <p> inside each list item is removed, or Gmail and other clients give every item paragraph margins.
 *   Its alignment and direction move to the <li>.
 * - A table cell's only <p> is removed for the same reason, and its alignment and direction move to the cell.
 *   The <colgroup> and minimum width the editor uses for editing are removed, and header cells are aligned to
 *   the side their text starts on.
 * - rgb() colours, which the browser writes, become hex, which older Outlook versions read more reliably.
 * - Empty paragraphs at the end are removed, so the email does not end in blank lines.
 * - Paragraphs, headings, lists and quotes get the editor's margins inline, and quotes its border, so the email is
 *   spaced as it was written. Tags that already have a margin are left alone.
 * - An editor with no text returns an empty string instead of "<p></p>".
 * @param {string | null | undefined} html
 * @returns {string}
 */
export const normalizeOutput = (html) => {
  if (!html) return '';
  const output = String(html)
    .replace(/<(p|h[1-6])([^>]*)><\/\1>/g, '<$1$2><br></$1>')
    .replace(LIST_ITEM_PARAGRAPH, (_match, li, para, text) => `<li${mergeAttributes(li, para)}>${text}`)
    .replace(
      CELL_PARAGRAPH,
      (_match, tag, cell, para, text) => `<${tag}${mergeAttributes(cell, para)}>${text}</${tag}>`
    )
    // Outlook doesn't know text-align: start, so header cells get the side their text starts on
    .replace(/<th\b[^>]*>/g, (tag) =>
      tag.replace('text-align: start;', /\sdir="rtl"/.test(tag) ? 'text-align: right;' : 'text-align: left;')
    )
    .replace(
      /rgb\(\s*(\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})\s*\)/g,
      (_match, r, g, b) => `#${[r, g, b].map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`
    )
    .replace(/<colgroup>[\s\S]*?<\/colgroup>/g, '')
    .replace(/(<table\b[^>]*style="[^"]*?)\s*min-width:\s*[\d.]+px;?/g, '$1')
    // The editor keeps an empty paragraph after a final list, quote or code block; it would be a blank line in the email
    .replace(/(?:<p[^>]*><br><\/p>)+$/, '')
    .replace(/(?<!&nbsp;)&nbsp;(?!&nbsp;|$|<\/(?:p|h[1-6]|li|blockquote|pre)>)/g, ' ')
    .replace(BLOCK_TAG, withBlockStyle);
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

const DATA_IMAGE = /<img\b[^>]*\ssrc\s*=\s*["']?\s*data:[^>]*>/gi;

/**
 * Remove base64 data: images, which email clients block, from stored HTML.
 * @param {string} value
 */
export const removeDataImages = (value) => String(value ?? '').replace(DATA_IMAGE, '');

/** True when stored HTML may hold a base64 image. */
export const hasDataImage = (value) => /data:image\//i.test(String(value ?? ''));

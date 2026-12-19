/**
 * HTML going into and coming out of the editor.
 *
 * The editor parses HTML with the browser's DOMParser and serializes its own document,
 * so these fix the few places where that round trip would change what an email shows.
 */

// <<First Name>> would be parsed as an unknown <First Name> tag and dropped, so pass angle markers as text
const ANGLE_MARKER = /<<([^<>]+)>>/g;

const HEADING = /<h([1-6])\b([^>]*)>([\s\S]*?)<\/h\1>/gi;

// The Text size nearest each heading; smaller headings are the size of body text
const HEADING_SIZE = { 1: 'xx-large', 2: 'large', 3: 'large' };

/**
 * Turn headings into bold paragraphs at the nearest text size, keeping their alignment and direction. The editor
 * has text sizes instead of headings, and without this a stored or pasted heading would load as plain text.
 * @param {string} html
 * @returns {string}
 */
const headingsToText = (html) =>
  String(html ?? '').replace(HEADING, (_match, level, attrs, text) => {
    const size = HEADING_SIZE[level];
    const sized = size ? `<span style="font-size: ${size};">${text}</span>` : text;
    return `<p${attrs}><strong>${sized}</strong></p>`;
  });

// A <div> with no blocks inside is a line of text, as the editor and Gmail write one. Read as a <p> it keeps its
// alignment and direction; the editor would otherwise make a plain paragraph of it.
const LINE = /<div\b([^>]*)>((?:(?!<\/?(?:div|p|ul|ol|table|blockquote|pre|hr)\b)[\s\S])*)<\/div>/gi;

// A margin of zeros in any unit, such as 0 or 0px 0px, up to the end of the declaration or the style
const ZERO = String.raw`:\s*0[a-z]*(?:\s+0[a-z]*)*\s*(?:;|"|'|$)`;
const ZERO_MARGIN = new RegExp(String.raw`\bmargin${ZERO}`, 'i');
const ZERO_TOP = new RegExp(String.raw`\bmargin-top${ZERO}`, 'i');
const ZERO_BOTTOM = new RegExp(String.raw`\bmargin-bottom${ZERO}`, 'i');

// A paragraph already drawn with no gap: margin: 0, as this editor wrote before 5.0 and Outlook writes, or a zero top
// and bottom, as Google Docs writes
const hasNoGap = (attrs) => ZERO_MARGIN.test(attrs) || (ZERO_TOP.test(attrs) && ZERO_BOTTOM.test(attrs));

const BLANK = /^\s*(?:<br\s*\/?>\s*)?$/i;

// A paragraph followed by one with text, or the start or end of a list or table, whose closing tags, unlike a list
// item's or a cell's, are always written. Tags are matched up to the next "<", and a paragraph's text up to the next
// <p, so the search stays linear on unclosed tags.
const PARAGRAPH_PAIR =
  /<(\/?)(?:ul|ol|table)\b[^<>]*>|<p\b([^<>]*)>((?:(?!<\/?p\b)[\s\S])*)<\/p>(?=\s*<p\b[^<>]*>(?!\s*(?:<br\s*\/?>\s*)?<\/p>))/gi;

/**
 * Add a blank line after each paragraph of an email from an older editor. It saved a bare <p>, which browsers and
 * email clients space a line apart, but the editor draws paragraphs with no margin, so those emails lost their gaps.
 * Its style makes no difference unless it already draws no gap. Empty paragraphs and those in lists and tables are
 * left alone. For stored emails only: a paste from Google Docs or Word brings its own spacing.
 * @param {string} html
 * @returns {string}
 */
export const spaceOldParagraphs = (html) => {
  let depth = 0; // Inside a list or table
  return String(html ?? '').replace(PARAGRAPH_PAIR, (match, close, attrs, text) => {
    if (attrs === undefined) {
      depth += close ? -1 : 1;
      return match;
    }
    if (depth > 0 || hasNoGap(attrs) || BLANK.test(text)) return match;
    return `${match}<p></p>`;
  });
};

// A <br> that ends a block, with only closing tags after it. A browser draws no line for it, but the editor would
// keep it as a line break and add its own after it, so a blank line saved as <div><br></div> came back two lines tall.
const CLOSING_BREAK = /<br\s*\/?>(?=(?:\s*<\/\w+>)*?\s*<\/(?:p|div|li|td|th|blockquote)>)/gi;

// The bold in a button's style: a link with display: inline-block and a background, as LinkButton reads one. Saving
// writes the button's whole style back, but read as it is, the bold also became a Bold mark, and each load added a
// <strong> inside the button. Each <a> tag is matched up to the next "<", so the search stays linear on any input;
// a single pattern reaching into the style took seconds on HTML with many unclosed <a tags.
const LINK_TAG = /<a\b[^<>]*>/gi;
const STYLE_ATTRIBUTE = /\sstyle="([^"]*)"/i;
const FONT_WEIGHT = /font-weight:[^;]*;?\s*/i;

// Takes out the font-weight declaration and nothing else: the rest of the style keeps its text, spacing included, as
// a value may hold a ";" of its own, such as &quot; or a data: URL
const dropFontWeight = (style) => {
  const match = FONT_WEIGHT.exec(style);
  if (!match) return style;
  const before = style.slice(0, match.index).trimEnd();
  const after = style.slice(match.index + match[0].length);
  return before && after ? `${before} ${after}` : before + after;
};

const dropButtonBold = (tag) =>
  tag.replace(STYLE_ATTRIBUTE, (attribute, style) => {
    if (!/display:\s*inline-block/i.test(style) || !/background/i.test(style)) return attribute;
    // A function, so a $ in the style is not read as a replacement pattern
    return attribute.replace(style, () => dropFontWeight(style));
  });

/**
 * Prepare stored or pasted HTML for the editor.
 * @param {string | null | undefined} html
 * @returns {string}
 */
export const normalizeInput = (html) => {
  if (!html) return '';
  return headingsToText(String(html).replace(ANGLE_MARKER, '&lt;&lt;$1&gt;&gt;'))
    .replace(LINE, '<p$1>$2</p>')
    .replace(CLOSING_BREAK, '')
    .replace(LINK_TAG, dropButtonBold);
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

// The editor's spacing, from style.css. Email clients give these tags bigger margins of their own. A quote has no
// indent in the editor, only its border. Paragraphs need none: they are written as <div>, which has no margin.
const BLOCK_STYLE = {
  HEADING: 'margin: 0.5em 0 0.25em;',
  LIST: 'margin: 0.25em 0;',
  QUOTE: 'margin: 0.25em 0; padding-left: 12px; border-left: 3px solid #d4d4d4; color: #525252;',
  // Without them a client shows its own <pre>: no shading, and long lines that run off a phone's screen
  CODE: [
    'margin: 0.25em 0;',
    'padding: 8px 10px;',
    'border-radius: 4px;',
    'background-color: #f5f5f5;',
    'font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;',
    'font-size: 0.9em;',
    'white-space: pre-wrap;',
    'overflow-wrap: anywhere;',
  ].join(' '),
};

const BLOCK_TAG = /<(h[1-6]|ul|ol|blockquote|pre)\b([^>]*)>/g;

const RGB = /rgb\(\s*(\d{1,3}),\s*(\d{1,3}),\s*(\d{1,3})\s*\)/g;

const toHex = (_match, r, g, b) => `#${[r, g, b].map((n) => Number(n).toString(16).padStart(2, '0')).join('')}`;

const blockStyle = (tag, attrs) => {
  if (tag === 'ul' || tag === 'ol') return BLOCK_STYLE.LIST;
  if (tag === 'pre') return BLOCK_STYLE.CODE;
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
 * - Headings, lists and quotes get the editor's margins inline, and quotes its border, so the email is spaced as
 *   it was written. Tags that already have a margin are left alone.
 * - Paragraphs are written as <div>, as Gmail writes a line: email clients give <p> a margin of a line above and
 *   below, and <div> none.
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
    // Only in style attributes: an email's own text may say rgb(…)
    .replace(/\sstyle="[^"]*"/g, (style) => style.replace(RGB, toHex))
    .replace(/<colgroup>[\s\S]*?<\/colgroup>/g, '')
    .replace(/(<table\b[^>]*style="[^"]*?)\s*min-width:\s*[\d.]+px;?/g, '$1')
    // The editor keeps an empty paragraph after a final list, quote or code block; it would be a blank line in the email
    .replace(/(?:<p[^>]*><br><\/p>)+$/, '')
    .replace(/(?<!&nbsp;)&nbsp;(?!&nbsp;|$|<\/(?:p|div|h[1-6]|li|blockquote|pre)>)/g, ' ')
    .replace(BLOCK_TAG, withBlockStyle)
    .replace(/<(\/?)p\b/g, '<$1div');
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

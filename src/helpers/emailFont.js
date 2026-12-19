import { DEFAULT_FONT_FAMILY, FONT_FAMILIES } from './fontFamilies.js';

// The wrapper withFont writes, matched whole: its font must be one of the menu's, so a Gmail line in its own font is
// not read as one
const WRAPPER = /^<div style="font-family: ([^";]+);">([\s\S]*)<\/div>$/;

/**
 * Wrap the email in the font picked in the Font menu. The default font, Arial, is Gmail's own and needs none.
 * @param {string} html
 * @param {string} fontFamily
 * @returns {string}
 */
export const withFont = (html, fontFamily) => {
  if (!html || fontFamily === DEFAULT_FONT_FAMILY) return html;
  return `<div style="font-family: ${fontFamily};">${html}</div>`;
};

/**
 * The email's font and the HTML inside its wrapper, from HTML that withFont wrote.
 * @param {string | null | undefined} html
 * @returns {{ fontFamily: string, html: string }} The default font and the HTML as it is, when there is no wrapper
 */
export const splitFont = (html) => {
  const value = String(html ?? '');
  const match = WRAPPER.exec(value);
  if (!match || !FONT_FAMILIES.some(({ family }) => family === match[1])) {
    return { fontFamily: DEFAULT_FONT_FAMILY, html: value };
  }
  return { fontFamily: match[1], html: match[2] };
};

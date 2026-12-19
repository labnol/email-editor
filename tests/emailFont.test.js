import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { splitFont, withFont } from '../src/helpers/emailFont.js';

const SERIF = "Georgia, 'Times New Roman', serif";
const ARIAL = 'Arial, Helvetica, sans-serif';

describe('withFont', () => {
  it("leaves an email in the default font, Gmail's Arial, as it is", () => {
    assert.equal(withFont('<div>Hi</div>', ARIAL), '<div>Hi</div>');
  });

  it('wraps an email in another font', () => {
    assert.equal(withFont('<div>Hi</div>', SERIF), `<div style="font-family: ${SERIF};"><div>Hi</div></div>`);
  });

  it('leaves an empty email empty', () => {
    assert.equal(withFont('', SERIF), '');
  });
});

describe('splitFont', () => {
  it('reads the font and the HTML inside the wrapper', () => {
    const html = '<div>One</div><div><br></div><div>Two</div>';
    assert.deepEqual(splitFont(withFont(html, SERIF)), { fontFamily: SERIF, html });
  });

  it('gives the default font for HTML without the wrapper', () => {
    assert.deepEqual(splitFont('<p>Hi</p>'), { fontFamily: ARIAL, html: '<p>Hi</p>' });
    assert.deepEqual(splitFont(null), { fontFamily: ARIAL, html: '' });
  });

  it('reads the wrapper with spaces or a line break around it', () => {
    assert.deepEqual(splitFont(`${withFont('<div>Hi</div>', SERIF)}\n`), { fontFamily: SERIF, html: '<div>Hi</div>' });
  });

  it('does not read a first line in a menu font as the wrapper of the whole email', () => {
    const html = `<div style="font-family: ${SERIF};">One</div><div>Two</div>`;
    assert.deepEqual(splitFont(html), { fontFamily: ARIAL, html });
  });

  it("does not read a Gmail line in a font that is not the menu's as the wrapper", () => {
    const html = '<div style="font-family: verdana, sans-serif;">One</div><div>Two</div>';
    assert.deepEqual(splitFont(html), { fontFamily: ARIAL, html });
  });
});

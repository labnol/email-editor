import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  hasDataImage,
  isEmptyHtml,
  markerText,
  normalizeInput,
  normalizeOutput,
  removeDataImages,
  spaceOldParagraphs,
} from '../src/helpers/html.js';

describe('normalizeInput', () => {
  it("drops a button's bold, which saving writes back, so loading doesn't add a <strong>", () => {
    const button = (style) => `<div><a href="https://example.com" style="${style}">Buy</a></div>`;
    assert.equal(
      normalizeInput(button('display: inline-block; background-color: #171717; font-weight: bold; color: #ffffff;')),
      '<p><a href="https://example.com" style="display: inline-block; background-color: #171717; color: #ffffff;">Buy</a></p>'
    );
    assert.equal(
      normalizeInput(button('font-weight: 700; display: inline-block; background: #2f6fb3;')),
      '<p><a href="https://example.com" style="display: inline-block; background: #2f6fb3;">Buy</a></p>'
    );
    // Not a button without a background, so its bold stays
    assert.equal(
      normalizeInput(button('display: inline-block; font-weight: bold; padding: 2px;')),
      '<p><a href="https://example.com" style="display: inline-block; font-weight: bold; padding: 2px;">Buy</a></p>'
    );
    // An ordinary bold link keeps its bold
    assert.equal(
      normalizeInput(button('font-weight: bold;')),
      '<p><a href="https://example.com" style="font-weight: bold;">Buy</a></p>'
    );
  });

  it("leaves the rest of a button's style as it was", () => {
    const button = (style) => `<a href="https://example.com" style="${style}">Buy</a>`;
    const quoted =
      'display:inline-block;background:url(data:image/png;base64,AA);font-family: &quot;Helvetica Neue&quot;, Arial';
    assert.equal(normalizeInput(button(quoted)), button(quoted), 'no font-weight: untouched');
    assert.equal(normalizeInput(button(`${quoted}; font-weight: bold`)), button(`${quoted};`));
    assert.equal(
      normalizeInput('<A STYLE="Display: Inline-Block; Background-Color: red; Font-Weight: bold;">Buy</A>'),
      '<A STYLE="Display: Inline-Block; Background-Color: red;">Buy</A>'
    );
  });

  it('stays fast on HTML with many unclosed links, as a pasted or stored email could have', () => {
    const SLOW_MS = 200; // 6.0.0 took about 1.7s on this
    const start = performance.now();
    normalizeInput('<a '.repeat(40_000));
    assert.ok(performance.now() - start < SLOW_MS);
  });

  it('returns an empty string for empty values', () => {
    assert.equal(normalizeInput(''), '');
    assert.equal(normalizeInput(null), '');
    assert.equal(normalizeInput(undefined), '');
  });

  it('escapes <<angle>> markers so the parser keeps them as text', () => {
    assert.equal(normalizeInput('<p>Hi <<First Name>>,</p>'), '<p>Hi &lt;&lt;First Name&gt;&gt;,</p>');
  });

  it('leaves {{markers}} and ordinary HTML alone', () => {
    const html = '<p>Hi <strong>{{First Name}}</strong>, <a href="https://example.com">x</a></p>';
    assert.equal(normalizeInput(html), html);
  });

  it('turns headings into bold paragraphs at the nearest text size, with their attributes', () => {
    assert.equal(
      normalizeInput('<h1 style="text-align: center;" dir="rtl">Title</h1><p>Body</p>'),
      '<p style="text-align: center;" dir="rtl"><strong><span style="font-size: xx-large;">Title</span></strong></p><p>Body</p>'
    );
    assert.equal(
      normalizeInput('<h3>Section</h3>'),
      '<p><strong><span style="font-size: large;">Section</span></strong></p>'
    );
    assert.equal(normalizeInput('<h4>Small <em>one</em></h4>'), '<p><strong>Small <em>one</em></strong></p>');
  });

  it('reads a <div> line as a paragraph, so it keeps its alignment and direction', () => {
    assert.equal(
      normalizeInput('<div style="text-align: center;" dir="rtl">Line</div><div><br></div>'),
      '<p style="text-align: center;" dir="rtl">Line</p><p></p>'
    );
    assert.equal(
      normalizeInput('<div dir="ltr"><div>One</div><div>Two</div></div>'),
      '<div dir="ltr"><p>One</p><p>Two</p></div>'
    );
    assert.equal(normalizeInput('<div><ul><li>a</li></ul></div>'), '<div><ul><li>a</li></ul></div>');
  });

  it('drops a <br> that ends a block, which the editor would show as a second line', () => {
    assert.equal(normalizeInput('<p>a</p><p><br></p>'), '<p>a</p><p></p>');
    assert.equal(normalizeInput('<div><b><br></b></div><ul><li><br></li></ul>'), '<p><b></b></p><ul><li></li></ul>');
    assert.equal(normalizeInput('<p>a<br>b</p><p>c<br><br></p>'), '<p>a<br>b</p><p>c<br></p>');
  });

  it('does not touch angle brackets that wrap real tags', () => {
    assert.equal(normalizeInput('<<b>bold</b>>'), '<<b>bold</b>>');
  });
});

describe('spaceOldParagraphs', () => {
  it('adds a blank line after each bare <p> from an older editor, which spaced paragraphs a line apart', () => {
    assert.equal(
      spaceOldParagraphs('<p>Hi Sam,</p><p>Thanks.</p>\n<p>Regards,<br>Alex</p>'),
      '<p>Hi Sam,</p><p></p><p>Thanks.</p><p></p>\n<p>Regards,<br>Alex</p>'
    );
  });

  it('adds the blank line whatever the style, unless the paragraph already has no gap', () => {
    assert.equal(
      spaceOldParagraphs('<p style="text-align: center; color: red;">a</p><p style="margin: 0 0 1em;">b</p><p>c</p>'),
      '<p style="text-align: center; color: red;">a</p><p></p><p style="margin: 0 0 1em;">b</p><p></p><p>c</p>'
    );
    const tight = [
      '<p style="margin: 0;">a</p>',
      '<p class="MsoNormal" style="margin:0in">b</p>',
      "<p style='margin: 0px 0px 0px 0px'>c</p>",
      '<p dir="ltr" style="line-height:1.38;margin-top:0pt;margin-bottom:0pt;">d</p>',
      '<p>e</p>',
    ].join('');
    assert.equal(spaceOldParagraphs(tight), tight);
  });

  it('adds no blank line where there is one, or in lists, tables and Gmail lines', () => {
    const html = '<p>a</p><p></p><p>b</p><p><br></p><p>c</p>';
    assert.equal(spaceOldParagraphs(html), html);
    const nested = [
      '<ul><li><p>f</p><p>g</p></li></ul>',
      '<table><tbody><tr><td><p>h</p><p>i</p></td></tr></tbody></table>',
      '<div>One</div><div>Two</div>',
    ].join('');
    assert.equal(spaceOldParagraphs(nested), nested);
  });

  it('spaces the paragraphs after a list whose items have no closing tags', () => {
    assert.equal(
      spaceOldParagraphs('<ul><li>a<li>b</ul><p>A</p><p>B</p>'),
      '<ul><li>a<li>b</ul><p>A</p><p></p><p>B</p>'
    );
  });

  it('stays fast on HTML with many unclosed paragraphs and lists', () => {
    const SLOW_MS = 200; // 1.5s before tags were matched up to the next "<"
    for (const unit of ['<p x', '<ul x', '<p>x']) {
      const start = performance.now();
      spaceOldParagraphs(unit.repeat(40_000));
      assert.ok(performance.now() - start < SLOW_MS, unit);
    }
  });
});

// A paragraph is written as a <div>; lists carry the editor's spacing inline
const P = '<div>';
const UL = '<ul style="margin: 0.25em 0;">';
const OL = '<ol style="margin: 0.25em 0;">';

describe('normalizeOutput', () => {
  it('returns an empty string for an empty editor', () => {
    assert.equal(normalizeOutput('<p></p>'), '');
    assert.equal(normalizeOutput('<p></p><p></p>'), '');
    assert.equal(normalizeOutput(''), '');
  });

  it('keeps blank lines by giving empty paragraphs a <br>', () => {
    assert.equal(normalizeOutput('<p>One</p><p></p><p>Two</p>'), `${P}One</div>${P}<br></div>${P}Two</div>`);
  });

  it('keeps attributes on empty paragraphs', () => {
    assert.equal(
      normalizeOutput('<p>a</p><p style="text-align: center"></p><p>b</p>'),
      `${P}a</div><div style="text-align: center"><br></div>${P}b</div>`
    );
  });

  it('turns a single &nbsp; into a space but keeps runs and trailing ones', () => {
    assert.equal(normalizeOutput('<p>a&nbsp;b</p>'), `${P}a b</div>`);
    assert.equal(normalizeOutput('<p>a&nbsp;&nbsp;b</p>'), `${P}a&nbsp;&nbsp;b</div>`);
    assert.equal(normalizeOutput('<p>a&nbsp;</p>'), `${P}a&nbsp;</div>`);
    assert.equal(normalizeOutput('<p>a&nbsp;<strong>b</strong></p>'), `${P}a <strong>b</strong></div>`);
  });

  it('removes the paragraph inside list items', () => {
    assert.equal(
      normalizeOutput('<ul><li><p>One</p></li><li><p>Two</p></li></ul>'),
      `${UL}<li>One</li><li>Two</li></ul>`
    );
  });

  it('removes it in nested lists, keeping the nested list', () => {
    assert.equal(
      normalizeOutput('<ol><li><p>One</p><ul><li><p>A</p></li></ul></li></ol>'),
      `${OL}<li>One${UL}<li>A</li></ul></li></ol>`
    );
  });

  it('moves the paragraph alignment and direction to the list item', () => {
    assert.equal(
      normalizeOutput('<ul><li><p dir="rtl" style="text-align: right;">x</p></li></ul>'),
      `${UL}<li dir="rtl" style="text-align: right;">x</li></ul>`
    );
  });

  it('keeps an empty list item visible', () => {
    assert.equal(normalizeOutput('<ul><li><p>a</p></li><li><p></p></li></ul>'), `${UL}<li>a</li><li><br></li></ul>`);
  });

  it('leaves list items with several paragraphs alone after the first', () => {
    assert.equal(normalizeOutput('<ul><li><p>a</p><p>b</p></li></ul>'), `${UL}<li>${P}a</div>${P}b</div></li></ul>`);
  });

  it('removes empty paragraphs at the end', () => {
    assert.equal(normalizeOutput('<ul><li><p>a</p></li></ul><p></p>'), `${UL}<li>a</li></ul>`);
    assert.equal(normalizeOutput('<p>a</p><p></p><p></p>'), `${P}a</div>`);
  });

  it('keeps empty paragraphs between text', () => {
    assert.equal(normalizeOutput('<p>a</p><p></p><p>b</p>'), `${P}a</div>${P}<br></div>${P}b</div>`);
  });

  it('keeps an image-only body', () => {
    const img = '<img src="https://example.com/a.png">';
    assert.equal(normalizeOutput(`<p>${img}</p>`), `${P}${img}</div>`);
  });

  it("gives a code block the editor's look in inline styles, once", () => {
    const code =
      'margin: 0.25em 0; padding: 8px 10px; border-radius: 4px; background-color: #f5f5f5; ' +
      'font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 0.9em; ' +
      'white-space: pre-wrap; overflow-wrap: anywhere;';
    const once = normalizeOutput('<pre><code>const a = 1;</code></pre>');
    assert.equal(once, `<pre style="${code}"><code>const a = 1;</code></pre>`);
    assert.equal(normalizeOutput(once), once);
  });

  it('gives headings and quotes the editor spacing, and quotes a border on the side their text starts', () => {
    assert.equal(normalizeOutput('<h2>Title</h2>'), '<h2 style="margin: 0.5em 0 0.25em;">Title</h2>');
    const quote = 'margin: 0.25em 0; padding-left: 12px; border-left: 3px solid #d4d4d4; color: #525252;';
    assert.equal(
      normalizeOutput('<blockquote><p>Q</p></blockquote>'),
      `<blockquote style="${quote}">${P}Q</div></blockquote>`
    );
    assert.match(
      normalizeOutput('<blockquote dir="rtl"><p>ق</p></blockquote>'),
      /^<blockquote dir="rtl" style="[^"]*padding-right: 12px; border-right: 3px solid #d4d4d4;/
    );
  });

  it('leaves a block that already has a margin alone, so its own output comes back the same', () => {
    const html =
      '<p>a</p><p style="text-align: center;">b</p><ul><li><p>c</p></li></ul><blockquote><p>d</p></blockquote>';
    const once = normalizeOutput(html);
    assert.equal(normalizeOutput(once), once);
    assert.equal(normalizeOutput('<p style="margin: 8px 0;">x</p>'), '<div style="margin: 8px 0;">x</div>');
  });
});

describe('normalizeOutput tables', () => {
  const CELL = 'border: 1px solid #d4d4d4; padding: 10px 14px; vertical-align: top;';
  const HEAD = `${CELL} background-color: #f5f5f5; font-weight: bold; text-align: start;`;

  it('takes the <p> out of each cell and drops the editor-only colgroup and minimum width', () => {
    const html =
      '<table style="border-collapse: collapse; min-width: 75px;"><colgroup><col style="min-width: 25px;"></colgroup>' +
      `<tbody><tr><th style="${HEAD}"><p>Item</p></th></tr>` +
      `<tr><td style="${CELL}"><p style="text-align: center;">{{Product}}</p></td></tr>` +
      `<tr><td style="${CELL}"><p></p></td></tr></tbody></table>`;
    assert.equal(
      normalizeOutput(html),
      '<table style="border-collapse: collapse;"><tbody>' +
        `<tr><th style="${HEAD.replace('start', 'left')}">Item</th></tr>` +
        `<tr><td style="${CELL} text-align: center;">{{Product}}</td></tr>` +
        `<tr><td style="${CELL}"><br></td></tr></tbody></table>`
    );
  });

  it('keeps several paragraphs in a cell, without their margins', () => {
    assert.equal(
      normalizeOutput('<table><tbody><tr><td><p>One</p><p>Two</p></td></tr></tbody></table>'),
      `<table><tbody><tr><td>${P}One</div>${P}Two</div></td></tr></tbody></table>`
    );
  });

  it('aligns a right-to-left header cell to the right', () => {
    const html = `<table><tbody><tr><th style="${HEAD}"><p dir="rtl">المنتج</p></th></tr></tbody></table>`;
    assert.match(normalizeOutput(html), /<th dir="rtl" style="[^"]*text-align: right;">المنتج<\/th>/);
  });

  it('writes rgb() colours as hex', () => {
    assert.equal(
      normalizeOutput('<p><span style="color: rgb(230, 0, 0);">Red</span></p>'),
      `${P}<span style="color: #e60000;">Red</span></div>`
    );
  });

  it('leaves rgb() in the text as it was written', () => {
    assert.equal(normalizeOutput('<p>Use rgb(255, 0, 0) for red</p>'), `${P}Use rgb(255, 0, 0) for red</div>`);
  });
});

describe('isEmptyHtml', () => {
  it('treats HTML with no text and no image as empty, whatever its tags', () => {
    for (const html of [
      '<p></p>',
      '<p><br></p><p><br></p>',
      '<p>&nbsp; &#160;</p>',
      '<h2></h2><p><strong></strong></p>',
      '<ul><li><br></li></ul>',
      '<blockquote><p><br></p></blockquote>',
      '<pre><code></code></pre>',
      '<table><tbody><tr><td><br></td></tr></tbody></table>',
    ]) {
      assert.equal(isEmptyHtml(html), true, html);
      assert.equal(normalizeOutput(html), '', html);
    }
    assert.equal(isEmptyHtml('<p><img src="https://a.com/x.png"></p>'), false);
    assert.equal(isEmptyHtml('<ul><li>One</li></ul>'), false);
  });

  it('detects empty markup', () => {
    assert.equal(isEmptyHtml('<p><br></p>'), true);
    assert.equal(isEmptyHtml('<p>&nbsp;</p>'), true);
    assert.equal(isEmptyHtml('<p>x</p>'), false);
    assert.equal(isEmptyHtml('<img src="a">'), false);
  });
});

describe('markerText', () => {
  it('wraps a column name in braces', () => {
    assert.equal(markerText('First Name'), '{{First Name}}');
    assert.equal(markerText('  Email  '), '{{Email}}');
  });

  it('accepts names that already have braces', () => {
    assert.equal(markerText('{{First Name}}'), '{{First Name}}');
  });

  it('returns an empty string for an empty name', () => {
    assert.equal(markerText(''), '');
    assert.equal(markerText(null), '');
  });
});

describe('removeDataImages', () => {
  it('removes base64 images from HTML and keeps linked ones', () => {
    const html = '<p>Logo <img alt="x" src="data:image/png;base64,AAAA"> and <img src="https://a.com/b.png"></p>';
    assert.equal(hasDataImage(html), true);
    assert.equal(removeDataImages(html), '<p>Logo  and <img src="https://a.com/b.png"></p>');
  });
});

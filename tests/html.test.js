import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  hasDataImage,
  isEmptyHtml,
  markerText,
  normalizeInput,
  normalizeOutput,
  removeDataImages,
} from '../src/html.js';

describe('normalizeInput', () => {
  it('returns an empty string for empty values', () => {
    assert.equal(normalizeInput(''), '');
    assert.equal(normalizeInput(null), '');
    assert.equal(normalizeInput(undefined), '');
  });

  it('escapes <<angle>> markers so the parser keeps them as text', () => {
    assert.equal(normalizeInput('<p>Hi <<First Name>>,</p>'), '<p>Hi &lt;&lt;First Name&gt;&gt;,</p>');
  });

  it('leaves {{markers}} and ordinary HTML alone', () => {
    const html = '<p>Hi <strong>{{First Name}}</strong></p><p><a href="https://example.com">x</a></p>';
    assert.equal(normalizeInput(html), html);
  });

  it('does not touch angle brackets that wrap real tags', () => {
    assert.equal(normalizeInput('<<b>bold</b>>'), '<<b>bold</b>>');
  });
});

describe('normalizeOutput', () => {
  it('returns an empty string for an empty editor', () => {
    assert.equal(normalizeOutput('<p></p>'), '');
    assert.equal(normalizeOutput('<p></p><p></p>'), '');
    assert.equal(normalizeOutput(''), '');
  });

  it('keeps blank lines by giving empty paragraphs a <br>', () => {
    assert.equal(normalizeOutput('<p>One</p><p></p><p>Two</p>'), '<p>One</p><p><br></p><p>Two</p>');
  });

  it('keeps attributes on empty paragraphs', () => {
    assert.equal(
      normalizeOutput('<p>a</p><p style="text-align: center"></p><p>b</p>'),
      '<p>a</p><p style="text-align: center"><br></p><p>b</p>'
    );
  });

  it('turns a single &nbsp; into a space but keeps runs and trailing ones', () => {
    assert.equal(normalizeOutput('<p>a&nbsp;b</p>'), '<p>a b</p>');
    assert.equal(normalizeOutput('<p>a&nbsp;&nbsp;b</p>'), '<p>a&nbsp;&nbsp;b</p>');
    assert.equal(normalizeOutput('<p>a&nbsp;</p>'), '<p>a&nbsp;</p>');
    assert.equal(normalizeOutput('<p>a&nbsp;<strong>b</strong></p>'), '<p>a <strong>b</strong></p>');
  });

  it('removes the paragraph inside list items', () => {
    assert.equal(
      normalizeOutput('<ul><li><p>One</p></li><li><p>Two</p></li></ul>'),
      '<ul><li>One</li><li>Two</li></ul>'
    );
  });

  it('removes it in nested lists, keeping the nested list', () => {
    assert.equal(
      normalizeOutput('<ol><li><p>One</p><ul><li><p>A</p></li></ul></li></ol>'),
      '<ol><li>One<ul><li>A</li></ul></li></ol>'
    );
  });

  it('moves the paragraph alignment and direction to the list item', () => {
    assert.equal(
      normalizeOutput('<ul><li><p dir="rtl" style="text-align: right;">x</p></li></ul>'),
      '<ul><li dir="rtl" style="text-align: right;">x</li></ul>'
    );
  });

  it('keeps an empty list item visible', () => {
    assert.equal(normalizeOutput('<ul><li><p>a</p></li><li><p></p></li></ul>'), '<ul><li>a</li><li><br></li></ul>');
  });

  it('leaves list items with several paragraphs alone after the first', () => {
    assert.equal(normalizeOutput('<ul><li><p>a</p><p>b</p></li></ul>'), '<ul><li><p>a</p><p>b</p></li></ul>');
  });

  it('removes empty paragraphs at the end', () => {
    assert.equal(normalizeOutput('<ul><li><p>a</p></li></ul><p></p>'), '<ul><li>a</li></ul>');
    assert.equal(normalizeOutput('<p>a</p><p></p><p></p>'), '<p>a</p>');
  });

  it('keeps empty paragraphs between text', () => {
    assert.equal(normalizeOutput('<p>a</p><p></p><p>b</p>'), '<p>a</p><p><br></p><p>b</p>');
  });

  it('keeps an image-only body', () => {
    const html = '<p><img src="https://example.com/a.png"></p>';
    assert.equal(normalizeOutput(html), html);
  });
});

describe('isEmptyHtml', () => {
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

  it('removes them from Markdown', () => {
    assert.equal(removeDataImages('Hi ![chart](data:image/png;base64,AAAA) there', 'markdown'), 'Hi  there');
    assert.equal(hasDataImage('![a](https://a.com/b.png)'), false);
  });
});

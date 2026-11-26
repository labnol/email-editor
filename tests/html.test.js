import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isEmptyHtml, markerText, normalizeInput, normalizeOutput } from '../src/html.js';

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
      normalizeOutput('<p>a</p><p style="text-align: center"></p>'),
      '<p>a</p><p style="text-align: center"><br></p>'
    );
  });

  it('turns a single &nbsp; into a space but keeps runs and trailing ones', () => {
    assert.equal(normalizeOutput('<p>a&nbsp;b</p>'), '<p>a b</p>');
    assert.equal(normalizeOutput('<p>a&nbsp;&nbsp;b</p>'), '<p>a&nbsp;&nbsp;b</p>');
    assert.equal(normalizeOutput('<p>a&nbsp;</p>'), '<p>a&nbsp;</p>');
    assert.equal(normalizeOutput('<p>a&nbsp;<strong>b</strong></p>'), '<p>a <strong>b</strong></p>');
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

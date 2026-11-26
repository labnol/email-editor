import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { isHttpUrl, validateImage } from '../src/image.js';

describe('validateImage', () => {
  it('accepts an image within the limit', () => {
    assert.equal(validateImage({ type: 'image/png', size: 1024 }), null);
  });

  it('rejects a missing file', () => {
    assert.equal(validateImage(null), 'Please select a file to upload');
  });

  it('rejects a file that is not an image, naming its type', () => {
    assert.equal(
      validateImage({ type: 'application/pdf', size: 10 }),
      'Please select a valid image file (application/pdf)'
    );
  });

  it('rejects a file over the default 4MB limit with the current wording', () => {
    assert.equal(
      validateImage({ type: 'image/jpeg', size: 4 * 1024 * 1024 + 1 }),
      'Please upload a file that is 4MB or smaller.'
    );
  });

  it('accepts a file exactly at the limit', () => {
    assert.equal(validateImage({ type: 'image/jpeg', size: 4 * 1024 * 1024 }), null);
  });

  it('words a custom limit', () => {
    assert.equal(
      validateImage({ type: 'image/gif', size: 600 * 1024 }, { maxSize: 512 * 1024 }),
      'Please upload a file that is 512KB or smaller.'
    );
  });
});

describe('isHttpUrl', () => {
  it('accepts http and https URLs', () => {
    assert.equal(isHttpUrl('https://example.com/a.png'), true);
    assert.equal(isHttpUrl('http://example.com/a.png'), true);
  });

  it('rejects data URLs, errors and non-strings', () => {
    assert.equal(isHttpUrl('data:image/png;base64,AAAA'), false);
    assert.equal(isHttpUrl('Error uploading image'), false);
    assert.equal(isHttpUrl(undefined), false);
  });
});

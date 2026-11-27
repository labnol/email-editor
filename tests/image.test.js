import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { dataImageToFile, isDataImage, isHttpUrl, readUpload, validateImage } from '../src/helpers/image.js';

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

  it('rejects SVG, which Gmail does not display', () => {
    assert.equal(
      validateImage({ type: 'image/svg+xml', size: 10 }),
      'Please select a valid image file (image/svg+xml)'
    );
  });

  it('accepts the types it is given', () => {
    assert.equal(validateImage({ type: 'image/svg+xml', size: 10 }, { types: ['image/svg+xml'] }), null);
    assert.equal(
      validateImage({ type: 'image/png', size: 10 }, { types: ['image/jpeg'] }),
      'Please select a valid image file (image/png)'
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

const PNG_DATA =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

describe('isDataImage', () => {
  it('accepts a base64 image and rejects other URLs', () => {
    assert.equal(isDataImage(PNG_DATA), true);
    assert.equal(isDataImage('https://example.com/a.png'), false);
    assert.equal(isDataImage('data:text/html;base64,PGI+'), false);
  });
});

describe('dataImageToFile', () => {
  it('decodes a base64 image into a file named by its type', async () => {
    const file = dataImageToFile(PNG_DATA);
    assert.equal(file.name, 'image.png');
    assert.equal(file.type, 'image/png');
    const bytes = new Uint8Array(await file.arrayBuffer());
    assert.deepEqual([...bytes.slice(1, 4)], [0x50, 0x4e, 0x47]); // "PNG"
  });

  it('names a JPEG .jpg and returns null for anything else', () => {
    assert.equal(dataImageToFile('data:image/jpeg;base64,/9j/').name, 'image.jpg');
    assert.equal(dataImageToFile('https://example.com/a.png'), null);
    assert.equal(dataImageToFile('data:image/png;base64,***'), null);
  });
});

describe('readUpload', () => {
  it('takes a URL', () => {
    assert.deepEqual(readUpload(' https://a.com/b.png '), { src: 'https://a.com/b.png' });
  });

  it('takes the stored size and scales it to fit an email', () => {
    assert.deepEqual(readUpload({ url: 'https://a.com/b.png', width: 1200, height: 400 }), {
      src: 'https://a.com/b.png',
      width: 600,
      height: 200,
    });
    assert.deepEqual(readUpload({ url: 'https://a.com/b.png', width: 300, height: 150 }), {
      src: 'https://a.com/b.png',
      width: 300,
      height: 150,
    });
  });

  it('ignores a size that is not a number', () => {
    assert.deepEqual(readUpload({ url: 'https://a.com/b.png', width: 'wide' }), { src: 'https://a.com/b.png' });
  });

  it('tells nothing from a bad URL', () => {
    assert.equal(readUpload(null), null);
    assert.equal(readUpload(''), null);
    assert.equal(readUpload('data:image/png;base64,AAAA'), false);
    assert.equal(readUpload({ width: 100 }), false);
  });
});

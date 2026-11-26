import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';

import { createApp } from './app.js';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64'
);
const ORIGIN = 'https://app.example.com';

// Stands in for a Cloud Storage bucket
const saved = [];
const bucket = {
  name: 'example-bucket',
  file: (name) => ({
    save: async (bytes, options) => {
      saved.push({ name, bytes, options });
    },
  }),
};

let server;
let url;

before(async () => {
  const app = createApp({
    bucket,
    allowedOrigins: [ORIGIN],
    authorize: async (request) => (request.get('authorization') === 'Bearer good' ? { email: 'a@example.com' } : null),
  });
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  url = `http://127.0.0.1:${server.address().port}`;
});

after(() => server.close());

const upload = (body, { token = 'good', type = 'image/png' } = {}) =>
  fetch(`${url}/upload`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': type, Origin: ORIGIN },
    body,
  });

describe('upload server', () => {
  it('stores an image and answers its public URL', async () => {
    const response = await upload(PNG);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), ORIGIN);
    const { url: imageUrl } = await response.json();
    assert.match(
      imageUrl,
      /^https:\/\/storage\.googleapis\.com\/example-bucket\/uploads\/\d{4}-\d{2}\/[0-9a-f-]{36}\.png$/
    );
    const last = saved.at(-1);
    assert.equal(imageUrl.endsWith(last.name), true);
    assert.equal(last.options.contentType, 'image/png');
    assert.deepEqual(last.bytes, PNG);
  });

  it('answers the CORS preflight for allowed origins only', async () => {
    const preflight = (origin) =>
      fetch(`${url}/upload`, {
        method: 'OPTIONS',
        headers: { Origin: origin, 'Access-Control-Request-Method': 'POST' },
      });
    const allowed = await preflight(ORIGIN);
    assert.equal(allowed.status, 204);
    assert.match(allowed.headers.get('access-control-allow-headers'), /Authorization/);
    const other = await preflight('https://evil.example.com');
    assert.equal(other.headers.get('access-control-allow-origin'), null);
  });

  it('refuses a caller without a valid token', async () => {
    const response = await upload(PNG, { token: 'bad' });
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), { error: 'Please sign in again.' });
  });

  it('checks the bytes, not the Content-Type', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    const response = await upload(svg, { type: 'image/png' });
    assert.equal(response.status, 415);
  });

  it('refuses an image over 4 MB', async () => {
    const big = Buffer.concat([PNG, Buffer.alloc(4 * 1024 * 1024)]);
    const response = await upload(big);
    assert.equal(response.status, 413);
    assert.deepEqual(await response.json(), { error: 'Please upload a file that is 4MB or smaller.' });
  });
});

import assert from 'node:assert/strict';
import { afterEach, describe, it, mock } from 'node:test';

import { googleTokenAuth } from './auth.js';

const request = (header) => ({ get: (name) => (name === 'authorization' ? header : undefined) });

// Stands in for Google's tokeninfo endpoint
const tokeninfo = (body, ok = true) =>
  mock.method(globalThis, 'fetch', async () => ({ ok, json: async () => body }));

afterEach(() => mock.restoreAll());

describe('googleTokenAuth', () => {
  const authorize = googleTokenAuth(['our-client']);

  it('accepts a token issued to our client', async () => {
    tokeninfo({ aud: 'our-client', expires_in: '3000', email: 'a@example.com' });
    assert.deepEqual(await authorize(request('Bearer token-1')), { email: 'a@example.com' });
  });

  it('checks a token with Google once, then remembers it', async () => {
    const fetch = tokeninfo({ aud: 'our-client', expires_in: '3000', email: 'b@example.com' });
    await authorize(request('Bearer token-2'));
    await authorize(request('Bearer token-2'));
    assert.equal(fetch.mock.callCount(), 1);
  });

  it('refuses a token issued to another app, a rejected token and no token', async () => {
    tokeninfo({ aud: 'someone-else', expires_in: '3000' });
    assert.equal(await authorize(request('Bearer token-3')), null);
    tokeninfo({ error: 'invalid_token' }, false);
    assert.equal(await authorize(request('Bearer token-4')), null);
    assert.equal(await authorize(request(undefined)), null);
  });
});

import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { beforeEach, describe, it, mock } from 'node:test';

import { OAuth2Client } from 'google-auth-library';

import { googleIdTokenAuth } from './auth.js';

// Our own key pair stands in for Google's signing keys, so real tokens can be made and checked offline
const KEY_ID = 'test-key';
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const otherKey = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;

const base64url = (value) => Buffer.from(value).toString('base64url');

const idToken = (claims = {}, key = privateKey) => {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(JSON.stringify({ alg: 'RS256', typ: 'JWT', kid: KEY_ID }));
  const payload = base64url(
    JSON.stringify({
      iss: 'https://accounts.google.com',
      aud: 'our-client',
      sub: '1234567890',
      email: 'a@example.com',
      email_verified: true,
      iat: now,
      exp: now + 3600,
      ...claims,
    })
  );
  const signature = sign('RSA-SHA256', Buffer.from(`${header}.${payload}`), key).toString('base64url');
  return `${header}.${payload}.${signature}`;
};

const request = (header) => ({ get: (name) => (name === 'authorization' ? header : undefined) });

describe('googleIdTokenAuth', () => {
  let authorize;

  beforeEach(() => {
    const client = new OAuth2Client();
    mock.method(client, 'getFederatedSignonCertsAsync', async () => ({
      certs: { [KEY_ID]: publicKey.export({ type: 'spki', format: 'pem' }) },
      format: 'PEM',
    }));
    authorize = googleIdTokenAuth(['our-client'], client);
  });

  it('accepts a token issued to our client', async () => {
    assert.deepEqual(await authorize(request(`Bearer ${idToken()}`)), { email: 'a@example.com', id: '1234567890' });
  });

  it('refuses a token issued to another app', async () => {
    assert.equal(await authorize(request(`Bearer ${idToken({ aud: 'someone-else' })}`)), null);
  });

  it('refuses an expired token', async () => {
    const past = Math.floor(Date.now() / 1000) - 7200;
    assert.equal(await authorize(request(`Bearer ${idToken({ iat: past, exp: past + 3600 })}`)), null);
  });

  it('refuses a token not signed by Google', async () => {
    assert.equal(await authorize(request(`Bearer ${idToken({}, otherKey)}`)), null);
  });

  it('refuses an unverified email, an access token and no token', async () => {
    assert.equal(await authorize(request(`Bearer ${idToken({ email_verified: false })}`)), null);
    assert.equal(await authorize(request('Bearer ya29.an-access-token')), null);
    assert.equal(await authorize(request(undefined)), null);
  });
});

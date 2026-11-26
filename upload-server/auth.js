import { OAuth2Client } from 'google-auth-library';

/**
 * Checks a Google ID token, sent as "Authorization: Bearer <token>". An ID token only says who the user is; unlike an
 * access token it cannot call Gmail or any other API, so a leaked one gives nothing away.
 *
 * The token's signature is checked against Google's public keys, which the library fetches and caches, so there is
 * no call to Google per upload. It must be issued to one of your OAuth client IDs, not expired, and for a verified
 * email address.
 *
 * @param {string[]} clientIds OAuth client IDs whose ID tokens are accepted
 * @param {OAuth2Client} [client] For tests
 * @returns {(request: import('express').Request) => Promise<{ email: string, id: string } | null>} The caller, or null
 */
export const googleIdTokenAuth =
  (clientIds, client = new OAuth2Client()) =>
  async (request) => {
    const idToken = /^Bearer\s+(\S+)$/i.exec(request.get('authorization') ?? '')?.[1];
    if (!idToken) return null;
    try {
      const ticket = await client.verifyIdToken({ idToken, audience: clientIds });
      const payload = ticket.getPayload();
      if (!payload?.email || !payload.email_verified) return null;
      return { email: payload.email, id: payload.sub };
    } catch {
      // Bad signature, wrong audience, expired or not a token at all
      return null;
    }
  };

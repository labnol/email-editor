// Checks a Google OAuth access token, sent as "Authorization: Bearer <token>", with Google's tokeninfo endpoint.
// The token must be issued to one of your OAuth client IDs, so tokens from other apps are refused.
// Results are cached until the token expires (at most 5 minutes), so each upload doesn't call Google.

const TOKENINFO = 'https://oauth2.googleapis.com/tokeninfo';
const cache = new Map();

/**
 * @param {string[]} clientIds OAuth client IDs whose tokens are accepted
 * @returns {(request: import('express').Request) => Promise<{ email?: string } | null>} The caller, or null
 */
export const googleTokenAuth = (clientIds) => async (request) => {
  const token = /^Bearer\s+(\S+)$/i.exec(request.get('authorization') ?? '')?.[1];
  if (!token) return null;

  const cached = cache.get(token);
  if (cached && cached.expires > Date.now()) return cached.user;

  const response = await fetch(`${TOKENINFO}?access_token=${encodeURIComponent(token)}`);
  if (!response.ok) return null;
  const info = await response.json();
  if (!clientIds.includes(info.aud) || Number(info.expires_in) <= 0) return null;

  const user = { email: info.email };
  const expires = Date.now() + Math.min(Number(info.expires_in) * 1000, 5 * 60 * 1000);
  if (cache.size > 10_000) cache.clear();
  cache.set(token, { user, expires });
  return user;
};

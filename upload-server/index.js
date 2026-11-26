import { Storage } from '@google-cloud/storage';

import { createApp } from './app.js';
import { googleIdTokenAuth } from './auth.js';

const list = (value) =>
  (value ?? '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

const { BUCKET, PUBLIC_BASE_URL, MAX_WIDTH, MAX_UPLOAD_MB, PORT = '8080' } = process.env;
const allowedOrigins = list(process.env.ALLOWED_ORIGINS);
const clientIds = list(process.env.OAUTH_CLIENT_IDS);

if (!BUCKET || !allowedOrigins.length || !clientIds.length) {
  console.error('Set BUCKET, ALLOWED_ORIGINS and OAUTH_CLIENT_IDS');
  process.exit(1);
}

// On Cloud Run the client signs in as the service's service account; no key file is needed
const bucket = new Storage().bucket(BUCKET);

const app = createApp({
  bucket,
  allowedOrigins,
  authorize: googleIdTokenAuth(clientIds),
  publicBaseUrl: PUBLIC_BASE_URL,
  maxWidth: MAX_WIDTH ? Number(MAX_WIDTH) : undefined,
  maxSize: MAX_UPLOAD_MB ? Number(MAX_UPLOAD_MB) * 1024 * 1024 : undefined,
});

app.listen(Number(PORT), () => console.log(`Listening on ${PORT}`));

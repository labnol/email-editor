import { randomUUID } from 'node:crypto';

import express from 'express';

import { detectImage, MAX_WIDTH, prepareImage } from './images.js';

// Larger than the editor's default 4 MB: wide images are scaled down before they're stored. Pass the same
// limit to the editor as maxImageSize, so users hear about a file that is too big before it uploads.
export const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10 MB
export const MAX_TOUCH = 100; // images per /touch call

/**
 * The upload service. POST /upload: the editor's onUploadImage sends the file as the raw request body; the service
 * stores it and answers { url }, which the editor puts in the email. POST /touch keeps an email's images from being
 * deleted. Errors answer { error }, which onUploadImage can throw.
 *
 * @param {object} options
 * @param {import('@google-cloud/storage').Bucket} options.bucket Where images go. Its objects must be publicly
 *   readable, because email clients load them without signing in.
 * @param {string[]} options.allowedOrigins Pages allowed to call the service from the browser
 * @param {(request: import('express').Request) => Promise<object | null>} options.authorize The caller, or null to refuse
 * @param {string} [options.prefix='uploads'] Folder in the bucket
 * @param {string} [options.publicBaseUrl] Base of the returned URLs; by default https://storage.googleapis.com/<bucket>
 * @param {number} [options.maxWidth=1200] Wider images are scaled down to this width
 * @param {number} [options.maxSize] Largest upload in bytes; 10 MB by default
 */
export const createApp = ({
  bucket,
  allowedOrigins,
  authorize,
  prefix = 'uploads',
  publicBaseUrl,
  maxWidth = MAX_WIDTH,
  maxSize = MAX_IMAGE_SIZE,
}) => {
  const app = express();
  app.disable('x-powered-by');
  const base = (publicBaseUrl ?? `https://storage.googleapis.com/${bucket.name}`).replace(/\/+$/, '');

  // CORS: the editor runs on another origin, and the Authorization header needs a preflight
  app.use((request, response, next) => {
    const origin = request.get('origin');
    if (origin && allowedOrigins.includes(origin)) {
      response.set({
        'Access-Control-Allow-Origin': origin,
        'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Allow-Headers': 'Authorization, Content-Type',
        'Access-Control-Max-Age': '3600',
        Vary: 'Origin',
      });
    }
    if (request.method === 'OPTIONS') return response.status(204).end();
    return next();
  });

  const signedIn = async (request, response, next) => {
    try {
      request.user = await authorize(request);
    } catch {
      request.user = null;
    }
    if (!request.user) return response.status(401).json({ error: 'Please sign in again.' });
    return next();
  };

  // The object name for one of our image URLs, or null for any other URL
  const namePattern = new RegExp(`^${prefix}/\\d{4}-\\d{2}/[0-9a-f-]{36}\\.(png|jpg|gif|webp)$`);
  const nameOf = (url) => {
    if (typeof url !== 'string' || !url.startsWith(`${base}/`)) return null;
    const name = url.slice(base.length + 1).split(/[?#]/)[0];
    return namePattern.test(name) ? name : null;
  };

  app.get('/healthz', (_request, response) => response.send('ok'));

  app.post(
    '/upload',
    // Check who is calling before reading the body
    signedIn,
    express.raw({ type: () => true, limit: maxSize }),
    async (request, response) => {
      const detected = detectImage(request.body);
      if (!detected) return response.status(415).json({ error: 'Please upload a PNG, JPEG, GIF or WebP image.' });

      // Scale down images too wide for an email, turn photos upright and drop their location data
      let image;
      try {
        image = await prepareImage(request.body, detected, { maxWidth });
      } catch {
        return response.status(415).json({ error: 'This image could not be read. Please try another one.' });
      }

      // A random name: nobody can guess other people's images, and two uploads never collide
      const date = new Date().toISOString().slice(0, 7); // 2026-11
      const name = `${prefix}/${date}/${randomUUID()}.${image.extension}`;
      await bucket.file(name).save(image.bytes, {
        resumable: false,
        contentType: image.type,
        metadata: {
          // The bucket deletes images a while after this date; /touch moves it forward when an email uses them
          customTime: new Date().toISOString(),
          // The name never changes, so email clients and proxies can cache it for good
          cacheControl: 'public, max-age=31536000, immutable',
          contentDisposition: 'inline',
        },
      });
      return response.json({ url: `${base}/${name}`, width: image.width, height: image.height });
    }
  );

  // Keep images alive: call with the image URLs of an email whenever it is saved or sent. Each image's date
  // moves to now, so the bucket's lifecycle rule counts from its last use, not its upload.
  // Answers { touched } with how many were updated; other URLs, and images already deleted, are skipped.
  app.post('/touch', signedIn, express.json({ limit: '64kb' }), async (request, response) => {
    const urls = Array.isArray(request.body?.urls) ? request.body.urls : [];
    const names = [...new Set(urls.map(nameOf).filter(Boolean))].slice(0, MAX_TOUCH);
    const customTime = new Date().toISOString();
    const results = await Promise.allSettled(names.map((name) => bucket.file(name).setMetadata({ customTime })));
    results
      .filter((result) => result.status === 'rejected' && result.reason?.code !== 404)
      .forEach((result) => console.error(result.reason));
    return response.json({ touched: results.filter((result) => result.status === 'fulfilled').length });
  });

  // Too large, or anything else that went wrong: answer in the same { error } shape
  app.use((error, _request, response, _next) => {
    if (error?.type === 'entity.too.large') {
      // The editor's own wording, so both say the same
      const megabytes = Math.round((maxSize / (1024 * 1024)) * 10) / 10;
      return response.status(413).json({ error: `Please upload a file that is ${megabytes}MB or smaller.` });
    }
    console.error(error);
    return response.status(500).json({ error: 'The image could not be saved. Please try again.' });
  });

  return app;
};

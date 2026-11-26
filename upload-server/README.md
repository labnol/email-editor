# Image upload server for Cloud Run

A sample service that takes images from the editor's `onUploadImage` and stores them in a Google Cloud Storage bucket. It answers each upload with the image's public URL, which the editor puts in the email.

- **Who can upload:** callers send a Google ID token for the signed-in user. The service checks its signature against Google's public keys, that it was issued to one of your OAuth client IDs, that it hasn't expired, and that the email is verified. An ID token only says who the user is: unlike an OAuth access token it can't read Gmail or call any other API, so the service never holds anything that could. Don't send access tokens here.
- **What it stores:** PNG, JPEG, GIF and WebP up to 10 MB, more than the editor's 4 MB default, since wide images are scaled down before they are stored. The type comes from the file's first bytes, not the browser's `Content-Type`, so an SVG or script renamed `.png` is refused.
- **Fits it to an email:** an image wider than 1200 px, twice the width Gmail shows a message at, is scaled down to 1200 px, keeping its proportions and, for GIF and WebP, its animation. Phone photos are turned upright and lose their metadata, including the GPS location. Anything else is stored byte for byte. The answer is `{ url, width, height }` with the stored size. Images with more than 40 million pixels are refused before they are decoded, since a small file can unpack to gigabytes.
- **Where:** `uploads/<year-month>/<random id>.<ext>` in the bucket. Random names, and a bucket that can't be listed, mean nobody can find another user's images, and the files are cached for a year because their names never change.
- **How long:** a bucket rule deletes each image a year after it was last used. Each image starts with its upload date, and `POST /touch` moves it forward whenever an email that uses it is saved or sent (see below).
- **Errors:** every failure answers `{ "error": "…" }` with a message for the user.

This is a starting point, not a hardened service. Add rate limits, quotas per user or a virus scan if you need them.

## Set up

Replace `PROJECT`, `REGION` and `BUCKET` with your own.

Create the bucket. Email clients load images without signing in, so the whole bucket is publicly readable: every image the service saves can be opened by anyone with its URL. Use this bucket only for email images.

```bash
gcloud storage buckets create gs://BUCKET --project=PROJECT --location=REGION --uniform-bucket-level-access
```

```bash
gcloud storage buckets add-iam-policy-binding gs://BUCKET --member=allUsers --role=roles/storage.legacyObjectReader
```

That role lets anyone open an image by its URL, but not list the bucket. Don't use `roles/storage.objectViewer` here: it also allows listing, so anyone could find every image.

Delete images a year after they were last used. `lifecycle.json` holds the rule; change `daysSinceCustomTime` to keep them for more or less time:

```bash
gcloud storage buckets update gs://BUCKET --lifecycle-file=lifecycle.json
```

The rule counts from each image's `customTime`, a date stored on the file. The service sets it to the upload time, and `/touch` moves it to now (see [Keep images alive](#keep-images-alive)). Cloud Storage deletes images itself, usually within a day of them reaching the age; the service does nothing. The rule only touches `uploads/`, so other files in the bucket stay.

An image that no email has used for a year is then gone, and old sent emails that showed it show a broken image.

Create a service account for the service. It may add files and change their dates, but not read, list or delete them, so a custom role grants just those two permissions:

```bash
gcloud iam service-accounts create email-images --project=PROJECT
```

```bash
gcloud iam roles create emailImages --project=PROJECT --title="Email images" --permissions=storage.objects.create,storage.objects.update
```

```bash
gcloud storage buckets add-iam-policy-binding gs://BUCKET --member=serviceAccount:email-images@PROJECT.iam.gserviceaccount.com --role=projects/PROJECT/roles/emailImages
```

Deploy. Copy the settings file, fill it in (it isn't committed), and run the script:

```bash
cp deploy.env.example deploy.env
```

```bash
./deploy.sh
```

`deploy.sh` runs `gcloud run deploy --source .`, so Cloud Build builds the `Dockerfile` and you don't need Docker. It deploys with `--allow-unauthenticated`, which lets browsers reach the service; the service then checks each caller's token itself. It gives each instance 1 GiB and at most 20 uploads at once, since resizing takes memory, caps the service at 10 instances (`MAX_INSTANCES`) to limit the cost of a flood, then prints the `/upload` and `/touch` URLs and checks `/healthz`. Run it again to deploy a change. A variable set in the shell wins over the file, as in `REGION=europe-west1 ./deploy.sh`.

The image is Node 22 on Debian slim, with production dependencies only (including `sharp`, which resizes images), running as the unprivileged `node` user.

### Settings

| Variable           | Example                                     |                                                                                          |
| ------------------ | ------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `BUCKET`           | `my-email-images`                           | Where images go.                                                                         |
| `ALLOWED_ORIGINS`  | `https://app.example.com`                   | Pages allowed to call the service, comma-separated. The exact origin the editor runs on. |
| `OAUTH_CLIENT_IDS` | `1234567890-abc.apps.googleusercontent.com` | OAuth client IDs whose ID tokens are accepted (the token's `aud`), comma-separated.      |
| `PUBLIC_BASE_URL`  | `https://images.example.com`                | Optional: a domain in front of the bucket, such as a load balancer with Cloud CDN.       |
| `MAX_WIDTH`        | `1200`                                      | Optional: wider images are scaled down to this many pixels.                              |
| `MAX_UPLOAD_MB`    | `10`                                        | Optional: the largest upload. Pass the same to the editor as `maxImageSize`.             |

`deploy.sh` also reads `PROJECT` and `REGION`, and optionally `SERVICE` (default `email-images`), `SERVICE_ACCOUNT` and `MAX_INSTANCES`.

## Call it from the editor

The image is the request body, so there is no form encoding to parse. `getIdToken` is however your app gets the signed-in user's Google ID token:

- **Google Identity Services** (Sign in with Google) in a web app: the `credential` it gives you is an ID token.
- **Google Apps Script:** `ScriptApp.getIdentityToken()` on the server, passed to the page. Add `openid` and `https://www.googleapis.com/auth/userinfo.email` to the manifest's `oauthScopes`; both are non-sensitive. Its `aud` is the OAuth client of the script's Cloud project, so put that client ID in `OAUTH_CLIENT_IDS`.

ID tokens last an hour, so get a fresh one when it's close to expiring rather than keeping one for the page's whole life.

```jsx
const UPLOAD_URL = 'https://email-images-xxxxxxxx.a.run.app/upload';

const uploadImage = async (file) => {
  const response = await fetch(UPLOAD_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await getIdToken()}`, 'Content-Type': file.type },
    body: file,
  });
  const { url, width, height, error } = await response.json().catch(() => ({}));
  // The editor shows "Sorry the file could not be uploaded! <message>" through onError
  if (!response.ok || !url) throw new Error(error ?? `Upload failed (${response.status})`);
  // With the stored size, the editor writes width and height attributes, at most 600 wide, which Outlook needs
  return { url, width, height };
};

// Match the server's limit, so a file that is too big is caught before it uploads
<EmailEditor
  value={html}
  onChange={setHtml}
  onUploadImage={uploadImage}
  onError={showToast}
  maxImageSize={10 * 1024 * 1024}
/>;
```

## Keep images alive

Call `/touch` with an email's image URLs whenever the email is saved or sent, from the browser or your server, with the same token. Each image's date moves to now, so the year starts again. URLs that are not this service's images are skipped, as are images already deleted; it answers `{ "touched": 2 }`. Up to 100 images per call.

```js
const TOUCH_URL = 'https://email-images-xxxxxxxx.a.run.app/touch';

const keepImages = async (html) => {
  const urls = [...html.matchAll(/<img\b[^>]*\ssrc="([^"]+)"/gi)].map(([, src]) => src.replaceAll('&amp;', '&'));
  if (!urls.length) return;
  await fetch(TOUCH_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await getIdToken()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ urls }),
  });
};
```

Cloud Storage only lets a file's `customTime` move forward, never back, so a late or repeated call can't shorten an image's life. Calling it once per save or per sending run is enough; it doesn't need to run for each recipient.

## Run it locally

```bash
npm install
```

```bash
npm test
```

The tests use a stand-in bucket, so they need no Google Cloud account. To run against a real bucket, sign in with `gcloud auth application-default login` and start it with the same variables:

```bash
BUCKET=my-email-images ALLOWED_ORIGINS=http://localhost:5173 OAUTH_CLIENT_IDS=1234567890-abc.apps.googleusercontent.com npm start
```

Or build and run the container:

```bash
docker build -t email-images .
```

```bash
docker run --rm -p 8080:8080 -e BUCKET=my-email-images -e ALLOWED_ORIGINS=http://localhost:5173 -e OAUTH_CLIENT_IDS=1234567890-abc.apps.googleusercontent.com email-images
```

The container has no Google credentials, so `/healthz` and the token check work but saving to the bucket doesn't. On Cloud Run it signs in as the service account.

# Image upload service for Cloud Run

A sample **upload service** that stores the editor's images in a Google Cloud Storage bucket and answers each upload with the image's public URL, which the editor puts in the email. The browser never calls it. The editor page hands the image to the **upload relay**, the Apps Script functions in [`apps-script/`](../apps-script), with `google.script.run`, and the relay sends it here with the **upload secret**. The service's URL and the secret never reach the page.

```mermaid
sequenceDiagram
    participant Page as Editor page (HTML dialog)
    participant Relay as Upload relay (Apps Script)
    participant Service as Upload service (Cloud Run)
    participant Bucket as Cloud Storage bucket
    participant Reader as Recipient's email client

    Page->>Relay: uploadImage({ type, data }) with google.script.run
    Relay->>Service: POST /upload, with the upload secret
    Service->>Service: Check the type, scale down, remove photo metadata
    Service->>Bucket: Save uploads/ID.png
    Service-->>Relay: { url, width, height }
    Relay-->>Page: { url, width, height }
    Note over Page: The editor inserts the image

    Note over Relay,Service: Each time the email is saved or sent
    Relay->>Service: POST /touch with the email's image URLs
    Service->>Bucket: Move each image's date to now

    Reader->>Bucket: Load the image by its public URL
```

- **Who can call it:** only the upload relay, with the upload secret in `Authorization: Bearer <secret>`. The service compares it in constant time and accepts nothing else. It sends no CORS headers, so a web page can't call it even with the URL.
- **What it stores:** PNG, JPEG, GIF and WebP up to 10 MB, more than the editor's 4 MB default, since wide images are scaled down before they are stored. The type comes from the file's first bytes, not the browser's `Content-Type`, so an SVG or script renamed `.png` is refused.
- **Fits it to an email:** an image wider than 1200 px, twice the width Gmail shows a message at, is scaled down to 1200 px, keeping its proportions and, for GIF and WebP, its animation. Phone photos are turned upright and lose their metadata, including the GPS location. Anything else is stored byte for byte. The answer is `{ url, width, height }` with the stored size. Images with more than 40 million pixels are refused before they are decoded, since a small file can unpack to gigabytes.
- **Where:** `uploads/<random id>.<ext>` in the bucket. Random names, and a bucket that can't be listed, mean nobody can find another user's images, and the files are cached for a year because their names never change.
- **How long:** a bucket rule deletes each image a year after it was last used. Each image starts with its upload date, and `POST /touch` moves it forward whenever an email that uses it is saved or sent (see below).
- **Errors:** every failure answers `{ "error": "…" }` with a message for the user.

This is a starting point, not a hardened service. Add rate limits, quotas per user or a virus scan if you need them.

## Why a Cloud Run service, not Apps Script alone?

Apps Script could write to the bucket itself, with a service account key and the Cloud Storage JSON API, and there would be nothing to deploy. It can't decode images, though, so it would lose:

- **Resizing.** Retina screenshots, often 2880 px wide and several MB, would go to every recipient at full size.
- **Photo clean-up.** Photos would keep their EXIF data, including the GPS location, or show sideways once it is removed.
- **A narrow credential.** A long-lived service account key, which many Google Cloud organizations block by default, would replace a secret that only this service accepts and that can be changed without downtime.

Checking the file type, reading the width and height, and the lifecycle rule would all work from Apps Script. They weren't the reason.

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

Create the shared secret in Secret Manager, a random 64-character string, and let the service account read it:

```bash
openssl rand -hex 32 | tr -d '\n' | gcloud secrets create email-images-upload-secret --project=PROJECT --data-file=-
```

```bash
gcloud secrets add-iam-policy-binding email-images-upload-secret --project=PROJECT --member=serviceAccount:email-images@PROJECT.iam.gserviceaccount.com --role=roles/secretmanager.secretAccessor
```

Copy it into your Apps Script project's Script Properties as `UPLOAD_SECRET` (Project Settings > Script Properties), and keep it nowhere else. After deploying, add the service URL there too, as `UPLOAD_SERVICE_URL` (see [Call it from Google Apps Script](#call-it-from-google-apps-script)):

```bash
gcloud secrets versions access latest --secret=email-images-upload-secret --project=PROJECT
```

Deploy. Copy the settings file, fill it in (it isn't committed), and run the script:

```bash
cp deploy.env.example deploy.env
```

```bash
./deploy.sh
```

`deploy.sh` runs `gcloud run deploy --source .`, so Cloud Build builds the `Dockerfile` and you don't need Docker. It reads the secret from Secret Manager, so it is never stored in the service's settings or in `deploy.env`. It deploys with `--allow-unauthenticated`, because Apps Script can't sign in to Cloud Run; the service checks the secret itself. It gives each instance 1 GiB and at most 20 uploads at once, since resizing takes memory, caps the service at 10 instances (`MAX_INSTANCES`) to limit the cost of a flood, then prints the `/upload` and `/touch` URLs and checks `/healthz`. Run it again to deploy a change. A variable set in the shell wins over the file, as in `REGION=europe-west1 ./deploy.sh`.

The image is Node 22 on Debian slim, with production dependencies only (including `sharp`, which resizes images), running as the unprivileged `node` user.

### Settings

| Variable          | Example                      |                                                                                       |
| ----------------- | ---------------------------- | ------------------------------------------------------------------------------------- |
| `BUCKET`          | `my-email-images`            | Where images go.                                                                      |
| `UPLOAD_SECRET`   | From Secret Manager          | The shared secret, at least 32 characters. Set by `deploy.sh`; see Change the secret. |
| `PUBLIC_BASE_URL` | `https://images.example.com` | Optional: a domain in front of the bucket, such as a load balancer with Cloud CDN.    |
| `MAX_WIDTH`       | `1200`                       | Optional: wider images are scaled down to this many pixels.                           |
| `MAX_UPLOAD_MB`   | `10`                         | Optional: the largest upload. Pass the same to the editor as `maxImageSize`.          |

`deploy.sh` also reads `PROJECT` and `REGION`, and optionally `SECRET_NAME` (default `email-images-upload-secret`), `SERVICE` (default `email-images`), `SERVICE_ACCOUNT` and `MAX_INSTANCES`.

## Call it from Google Apps Script

**In the page,** `onUploadImage` hands the image to the server. `google.script.run` can't send a `File`, so it goes as base64:

```jsx
import { EmailEditor, readAsDataURL } from '@labnol/email-editor';

const uploadImage = async (file) => {
  const dataUrl = await readAsDataURL(file);
  return new Promise((resolve, reject) => {
    google.script.run
      // { url, width, height }: with the size, the editor writes width and height, at most 600 wide, for Outlook
      .withSuccessHandler(resolve)
      // The editor shows "Sorry the file could not be uploaded! <message>" through onError
      .withFailureHandler((error) => reject(new Error(error.message)))
      .uploadImage({ type: file.type, data: dataUrl.slice(dataUrl.indexOf(',') + 1) });
  });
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

**On the server,** copy [`apps-script/`](../apps-script) into your Apps Script project: `upload.js` has `uploadImage`, `service.js` sends the image on with the secret, and `touch.js` keeps images alive (see below). In Script Properties (Project Settings > Script Properties), set `UPLOAD_SERVICE_URL` to the service URL `deploy.sh` prints, without `/upload`, and `UPLOAD_SECRET` as above.

- `uploadImage` is the only function the page can call. `google.script.run` can't call the helpers, since their names end in `_`, so the page can't send anything else to the service.
- If your manifest lists `oauthScopes`, add `https://www.googleapis.com/auth/script.external_request`, which `UrlFetchApp` needs.
- To check the setup, run `uploadImage({ type: 'image/png', data: '…' })` once from the script editor with a small image's base64. It returns `{ url, width, height }`, or the service's error message.
- Base64 makes each upload about a third larger, and `google.script.run` adds a second or so; the editor shows its placeholder meanwhile.
- Each image uses one `UrlFetchApp` call from the script's daily quota.
- Anyone who can run the script can upload through it, so it is as open as the script itself. Check the user's license or plan in `uploadImage` if uploads are a paid feature.

## Keep images alive

Call `/touch` with an email's image URLs whenever the email is saved or sent. Each image's date moves to now, so the year starts again. URLs that are not this service's images are skipped, as are images already deleted; it answers `{ "touched": 2 }`. Up to 100 images per call. In Apps Script, call `keepImages_(html)` from [`apps-script/touch.js`](../apps-script/touch.js) in your own save and send code, with the email's HTML. It sends only your bucket's images, so set `IMAGE_BASE_URL` in Script Properties to the start of their URLs: `https://storage.googleapis.com/BUCKET`, or your `PUBLIC_BASE_URL` if you set one.

Cloud Storage only lets a file's `customTime` move forward, never back, so a late or repeated call can't shorten an image's life. Calling it once per save or per sending run is enough; it doesn't need to run for each recipient.

## Change the secret

The service accepts several secrets separated by commas, so you can change it without a moment where uploads fail:

1. Add a version to the secret holding the old and new secrets, `OLD,NEW`, and run `./deploy.sh`.
2. Put the new secret in Script Properties.
3. Add a version holding only `NEW`, and run `./deploy.sh` again.

## Run it locally

```bash
npm install
```

```bash
npm test
```

The tests use a stand-in bucket, so they need no Google Cloud account. To run against a real bucket, sign in with `gcloud auth application-default login` and start it with the same variables:

```bash
BUCKET=my-email-images UPLOAD_SECRET=$(openssl rand -hex 32) npm start
```

Or build and run the container:

```bash
docker build -t email-images .
```

```bash
docker run --rm -p 8080:8080 -e BUCKET=my-email-images -e UPLOAD_SECRET=$(openssl rand -hex 32) email-images
```

The container has no Google credentials, so `/healthz` and the secret check work but saving to the bucket doesn't. On Cloud Run it signs in as the service account.

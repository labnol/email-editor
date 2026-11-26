# Image upload server for Cloud Run

A sample service that takes images from the editor's `onUploadImage` and stores them in a Google Cloud Storage bucket. It answers each upload with the image's public URL, which the editor puts in the email.

- **Who can upload:** callers send a Google OAuth access token. The service checks with Google that the token was issued to one of your OAuth client IDs, so tokens from other apps are refused.
- **What it stores:** PNG, JPEG, GIF and WebP up to 4 MB. The type comes from the file's first bytes, not the browser's `Content-Type`, so an SVG or script renamed `.png` is refused.
- **Where:** `uploads/<year-month>/<random id>.<ext>` in the bucket. Random names, and a bucket that can't be listed, mean nobody can find another user's images, and the files are cached for a year because their names never change.
- **How long:** a bucket rule deletes each image a year after it was uploaded (see below).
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

Delete images a year after they were uploaded. `lifecycle.json` holds the rule; change `age` (in days) to keep them for more or less time:

```bash
gcloud storage buckets update gs://BUCKET --lifecycle-file=lifecycle.json
```

Cloud Storage applies the rule itself, usually within a day of an image reaching that age; the service does nothing. The rule only touches `uploads/`, so other files in the bucket stay.

After that, emails that use a deleted image show a broken image, including emails sent long ago and saved drafts or templates that are still in use. The age counts from the upload, not from the last time an email used the image. Pick a time longer than your users keep reusing a template.

Create a service account for the service, and let it add files to the bucket and nothing else:

```bash
gcloud iam service-accounts create email-images --project=PROJECT
```

```bash
gcloud storage buckets add-iam-policy-binding gs://BUCKET --member=serviceAccount:email-images@PROJECT.iam.gserviceaccount.com --role=roles/storage.objectCreator
```

Deploy from this folder. `--allow-unauthenticated` lets browsers reach the service; the service then checks each caller's token itself.

```bash
gcloud run deploy email-images --source . --project=PROJECT --region=REGION --service-account=email-images@PROJECT.iam.gserviceaccount.com --allow-unauthenticated --set-env-vars='^;^BUCKET=BUCKET;ALLOWED_ORIGINS=https://app.example.com;OAUTH_CLIENT_IDS=1234567890-abc.apps.googleusercontent.com'
```

### Settings

| Variable           | Example                                     |                                                                                          |
| ------------------ | ------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `BUCKET`           | `my-email-images`                           | Where images go.                                                                         |
| `ALLOWED_ORIGINS`  | `https://app.example.com`                   | Pages allowed to call the service, comma-separated. The exact origin the editor runs on. |
| `OAUTH_CLIENT_IDS` | `1234567890-abc.apps.googleusercontent.com` | OAuth client IDs whose access tokens are accepted, comma-separated.                      |
| `PUBLIC_BASE_URL`  | `https://images.example.com`                | Optional: a domain in front of the bucket, such as a load balancer with Cloud CDN.       |

## Call it from the editor

The image is the request body, so there is no form encoding to parse. `getAccessToken` is however your app gets the signed-in user's Google OAuth access token.

```jsx
const UPLOAD_URL = 'https://email-images-xxxxxxxx.a.run.app/upload';

const uploadImage = async (file) => {
  const response = await fetch(UPLOAD_URL, {
    method: 'POST',
    headers: { Authorization: `Bearer ${await getAccessToken()}`, 'Content-Type': file.type },
    body: file,
  });
  const { url, error } = await response.json().catch(() => ({}));
  // The editor shows "Sorry the file could not be uploaded! <message>" through onError
  if (!response.ok || !url) throw new Error(error ?? `Upload failed (${response.status})`);
  return url;
};

<EmailEditor value={html} onChange={setHtml} onUploadImage={uploadImage} onError={showToast} />;
```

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

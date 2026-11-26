#!/usr/bin/env bash
# Build and deploy the upload server to Cloud Run from the command line.
#
#   cp deploy.env.example deploy.env   # once: fill in your project, bucket and origins
#   ./deploy.sh
#
# Settings come from deploy.env, or from the environment, which wins. Cloud Build builds the Dockerfile in this
# folder, so Docker is not needed on this machine. Run the one-time setup in README.md first.
set -euo pipefail
cd "$(dirname "$0")"

if [[ -f deploy.env ]]; then
  # Values already in the environment win over the file
  while IFS='=' read -r name value; do
    [[ -z "$name" || "$name" == \#* ]] && continue
    [[ -z "${!name:-}" ]] && export "$name=$value"
  done < deploy.env
fi

: "${PROJECT:?Set PROJECT in deploy.env}"
: "${REGION:?Set REGION in deploy.env}"
: "${BUCKET:?Set BUCKET in deploy.env}"
: "${ALLOWED_ORIGINS:?Set ALLOWED_ORIGINS in deploy.env}"
: "${OAUTH_CLIENT_IDS:?Set OAUTH_CLIENT_IDS in deploy.env}"
SERVICE="${SERVICE:-email-images}"
SERVICE_ACCOUNT="${SERVICE_ACCOUNT:-email-images@${PROJECT}.iam.gserviceaccount.com}"
MAX_INSTANCES="${MAX_INSTANCES:-10}"

# "|" separates the variables, because ALLOWED_ORIGINS and OAUTH_CLIENT_IDS hold commas
env_vars="^|^BUCKET=${BUCKET}|ALLOWED_ORIGINS=${ALLOWED_ORIGINS}|OAUTH_CLIENT_IDS=${OAUTH_CLIENT_IDS}"
[[ -n "${PUBLIC_BASE_URL:-}" ]] && env_vars+="|PUBLIC_BASE_URL=${PUBLIC_BASE_URL}"
[[ -n "${MAX_WIDTH:-}" ]] && env_vars+="|MAX_WIDTH=${MAX_WIDTH}"
[[ -n "${MAX_UPLOAD_MB:-}" ]] && env_vars+="|MAX_UPLOAD_MB=${MAX_UPLOAD_MB}"

echo "Deploying ${SERVICE} to ${PROJECT} (${REGION})"

# --allow-unauthenticated lets browsers reach the service; it checks each caller's token itself.
# --max-instances caps the cost if someone floods it. Resizing a large image takes memory, so each instance
# gets 1 GiB and handles at most 20 uploads at once.
gcloud run deploy "$SERVICE" \
  --source . \
  --project "$PROJECT" \
  --region "$REGION" \
  --service-account "$SERVICE_ACCOUNT" \
  --allow-unauthenticated \
  --set-env-vars "$env_vars" \
  --memory 1Gi \
  --concurrency 20 \
  --cpu 1 \
  --max-instances "$MAX_INSTANCES" \
  --quiet

url="$(gcloud run services describe "$SERVICE" --project "$PROJECT" --region "$REGION" --format 'value(status.url)')"
echo
echo "Upload: ${url}/upload"
echo "Touch:  ${url}/touch"
curl -fsS "${url}/healthz" >/dev/null && echo "Health check passed"

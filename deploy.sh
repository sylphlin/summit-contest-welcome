#!/usr/bin/env bash
set -euo pipefail

PROJECT_ID="${PROJECT_ID:-summit-contest-2027}"
REGION="${REGION:-asia-east1}"
BUCKET="${BUCKET:-summit-welcome-summit-contest-2027}"
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "Deploying Welcome Page to gs://${BUCKET} (project: ${PROJECT_ID}, region: ${REGION})..."

# Ensure bucket exists (idempotent)
if ! gcloud storage buckets describe "gs://${BUCKET}" --project="${PROJECT_ID}" >/dev/null 2>&1; then
  gcloud storage buckets create "gs://${BUCKET}" \
    --project="${PROJECT_ID}" \
    --location="${REGION}" \
    --uniform-bucket-level-access
fi

# Configure static website index/404 pages
gcloud storage buckets update "gs://${BUCKET}" \
  --project="${PROJECT_ID}" \
  --web-main-page-suffix=index.html \
  --web-error-page=index.html

# Upload dynamic / frequently-updated files with no-cache
gcloud storage cp \
  --project="${PROJECT_ID}" \
  --cache-control="no-cache, max-age=0" \
  "${SCRIPT_DIR}/index.html" \
  "${SCRIPT_DIR}/config.json" \
  "gs://${BUCKET}/"

gcloud storage cp \
  --project="${PROJECT_ID}" \
  --cache-control="no-cache, max-age=0" \
  "${SCRIPT_DIR}/locales/"*.json \
  "gs://${BUCKET}/locales/"

# Upload static styles, icon, and JS modules
# Note: Standalone rules manuals (rules/*.html) are published via GitHub Pages
# (.github/workflows/pages.yml) for event QR codes, while GCS hosts the main Welcome Page.
gcloud storage cp \
  --project="${PROJECT_ID}" \
  --cache-control="public, max-age=300" \
  "${SCRIPT_DIR}/styles.css" \
  "${SCRIPT_DIR}/favicon.svg" \
  "gs://${BUCKET}/"

gcloud storage cp \
  --project="${PROJECT_ID}" \
  --cache-control="public, max-age=300" \
  "${SCRIPT_DIR}/js/"*.js \
  "gs://${BUCKET}/js/"

echo ""
echo "Upload complete!"
echo "Public URL: https://storage.googleapis.com/${BUCKET}/index.html"
echo ""
echo "NOTE: If this bucket is not yet publicly readable, run the following command once manually:"
echo "  gcloud storage buckets add-iam-policy-binding gs://${BUCKET} --member=allUsers --role=roles/storage.objectViewer --project=${PROJECT_ID}"

#!/usr/bin/env bash
# Deploys SuaraAI to Google Cloud Run. Run it in Google Cloud Shell:
#
#   git clone https://github.com/Chee613/SuaraAI.git && cd SuaraAI && bash deploy.sh
#
# It asks for your project ID and (optionally) your Gemini API key. The key is
# read without echoing and stored only as a Cloud Run environment variable.
set -euo pipefail

SERVICE="${SERVICE:-suaraai}"
REGION="${REGION:-asia-southeast1}"   # Singapore, closest to Penang

PROJECT="$(gcloud config get-value project 2>/dev/null || true)"
read -rp "Google Cloud project ID [${PROJECT:-none}]: " INPUT
PROJECT="${INPUT:-$PROJECT}"
if [ -z "$PROJECT" ]; then
  echo "A project ID is needed (create one at https://console.cloud.google.com/projectcreate)." >&2
  exit 1
fi
gcloud config set project "$PROJECT" >/dev/null

read -rsp "Gemini API key (input hidden; press Enter to keep the current one): " GEMINI_KEY
echo

echo "Enabling Cloud Run, Cloud Build and Artifact Registry..."
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com

ARGS=(
  --source .
  --region "$REGION"
  --allow-unauthenticated
  --min-instances 0
  --max-instances 3
  --memory 512Mi
  --timeout 120
  --quiet
)
if [ -n "$GEMINI_KEY" ]; then
  ARGS+=(--update-env-vars "GEMINI_API_KEY=${GEMINI_KEY}")
fi

echo "Building and deploying (takes about 3-5 minutes)..."
gcloud run deploy "$SERVICE" "${ARGS[@]}"
unset GEMINI_KEY

URL="$(gcloud run services describe "$SERVICE" --region "$REGION" --format='value(status.url)')"
echo
echo "SuaraAI is live: ${URL}"
echo "Gemini status:   ${URL}/api/health"

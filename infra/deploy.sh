#!/usr/bin/env bash
# ============================================================
# Emergency First Aid Coach — One-Click Deployment Script
# Deploys backend to Google Cloud Run with all required services
# ============================================================

set -euo pipefail

# ── Color output ──────────────────────────────────────────────
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

log_info()    { echo -e "${BLUE}[INFO]${NC} $1"; }
log_success() { echo -e "${GREEN}[✓]${NC} $1"; }
log_warn()    { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error()   { echo -e "${RED}[ERROR]${NC} $1"; exit 1; }

# ── Parse args ────────────────────────────────────────────────
PROJECT_ID=""
REGION="us-central1"
SERVICE_NAME="emergency-first-aid-coach"
IMAGE_TAG="latest"

while [[ $# -gt 0 ]]; do
  case $1 in
    --project)   PROJECT_ID="$2"; shift 2 ;;
    --region)    REGION="$2"; shift 2 ;;
    --service)   SERVICE_NAME="$2"; shift 2 ;;
    --tag)       IMAGE_TAG="$2"; shift 2 ;;
    -h|--help)
      echo "Usage: $0 --project PROJECT_ID [--region REGION] [--service SERVICE_NAME]"
      exit 0
      ;;
    *) log_error "Unknown argument: $1" ;;
  esac
done

[[ -z "$PROJECT_ID" ]] && log_error "Required: --project PROJECT_ID"

IMAGE_URI="gcr.io/${PROJECT_ID}/${SERVICE_NAME}:${IMAGE_TAG}"

echo ""
echo "════════════════════════════════════════════════════"
echo "  🚨 Emergency First Aid Coach — Cloud Deployment"
echo "════════════════════════════════════════════════════"
echo "  Project:  $PROJECT_ID"
echo "  Region:   $REGION"
echo "  Service:  $SERVICE_NAME"
echo "  Image:    $IMAGE_URI"
echo "════════════════════════════════════════════════════"
echo ""

# ── Check prerequisites ───────────────────────────────────────
log_info "Checking prerequisites..."
command -v gcloud >/dev/null 2>&1 || log_error "gcloud CLI not found. Install at: https://cloud.google.com/sdk"
command -v docker  >/dev/null 2>&1 || log_error "Docker not found. Install at: https://docs.docker.com/get-docker/"
log_success "Prerequisites OK"

# ── Set GCP project ───────────────────────────────────────────
log_info "Configuring GCP project: $PROJECT_ID"
gcloud config set project "$PROJECT_ID"

# ── Enable required APIs ──────────────────────────────────────
log_info "Enabling required Google Cloud APIs..."
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  secretmanager.googleapis.com \
  logging.googleapis.com \
  artifactregistry.googleapis.com \
  --project="$PROJECT_ID"
log_success "APIs enabled"

# ── Store Gemini API key in Secret Manager ────────────────────
SECRET_NAME="gemini-api-key"
if ! gcloud secrets describe "$SECRET_NAME" --project="$PROJECT_ID" >/dev/null 2>&1; then
  log_info "Creating Secret Manager secret for Gemini API key..."
  echo "Enter your Gemini API key (input hidden):"
  read -rs GEMINI_KEY
  echo ""
  echo -n "$GEMINI_KEY" | gcloud secrets create "$SECRET_NAME" \
    --data-file=- \
    --replication-policy="automatic" \
    --project="$PROJECT_ID"
  log_success "Gemini API key stored in Secret Manager"
else
  log_warn "Secret '$SECRET_NAME' already exists — skipping creation"
fi

# ── Build and push Docker image ───────────────────────────────
log_info "Building Docker image..."
cd "$(dirname "$0")/../backend"

gcloud auth configure-docker gcr.io --quiet

docker build -t "$IMAGE_URI" .
log_success "Image built: $IMAGE_URI"

log_info "Pushing image to Google Container Registry..."
docker push "$IMAGE_URI"
log_success "Image pushed"

# ── Deploy to Cloud Run ───────────────────────────────────────
log_info "Deploying to Cloud Run..."

# Get the Cloud Run service account
SA_EMAIL="$(gcloud projects describe "$PROJECT_ID" --format='value(projectNumber)')-compute@developer.gserviceaccount.com"

# Grant secret access
gcloud secrets add-iam-policy-binding "$SECRET_NAME" \
  --member="serviceAccount:${SA_EMAIL}" \
  --role="roles/secretmanager.secretAccessor" \
  --project="$PROJECT_ID" \
  --quiet

gcloud run deploy "$SERVICE_NAME" \
  --image="$IMAGE_URI" \
  --region="$REGION" \
  --platform=managed \
  --allow-unauthenticated \
  --port=8080 \
  --memory=1Gi \
  --cpu=1 \
  --min-instances=0 \
  --max-instances=10 \
  --timeout=3600 \
  --set-env-vars="ENVIRONMENT=production,GEMINI_MODEL=gemini-2.0-flash-exp,GOOGLE_CLOUD_PROJECT=${PROJECT_ID},GOOGLE_CLOUD_REGION=${REGION}" \
  --set-secrets="GEMINI_API_KEY=${SECRET_NAME}:latest" \
  --project="$PROJECT_ID"

# ── Get service URL ───────────────────────────────────────────
SERVICE_URL=$(gcloud run services describe "$SERVICE_NAME" \
  --region="$REGION" \
  --project="$PROJECT_ID" \
  --format='value(status.url)')

echo ""
echo "════════════════════════════════════════════════════"
echo -e "  ${GREEN}✅ DEPLOYMENT COMPLETE${NC}"
echo "════════════════════════════════════════════════════"
echo "  🌐 Service URL: $SERVICE_URL"
echo "  📋 Health check: $SERVICE_URL/health"
echo "  🔌 WebSocket:   ${SERVICE_URL/https/wss}/ws/session"
echo "════════════════════════════════════════════════════"
echo ""
echo "Next steps:"
echo "  1. Update VITE_BACKEND_URL in frontend/.env to: $SERVICE_URL"
echo "  2. Deploy frontend: cd frontend && npm run build"
echo "  3. Test: curl $SERVICE_URL/health"
echo ""

# Infrastructure & Deployment

## Quick Deploy (Recommended)

```bash
chmod +x infra/deploy.sh
./infra/deploy.sh --project YOUR_GCP_PROJECT_ID
```

That's it. The script handles everything.

## What Gets Deployed

| Resource | Type | Purpose |
|----------|------|---------|
| Cloud Run Service | Compute | Backend API + WebSocket server |
| Secret Manager | Security | Gemini API key storage |
| Cloud Logging | Observability | Request/error logging |
| Artifact Registry | Storage | Docker images |

## Terraform (Alternative)

```bash
cd infra/terraform
terraform init
terraform plan \
  -var="project_id=YOUR_PROJECT_ID" \
  -var="gemini_api_key=YOUR_KEY"
terraform apply
```

## CI/CD (GitHub Actions)

The `.github/workflows/deploy.yml` pipeline automatically deploys on every push to `main`.

Required GitHub Secrets:
- `GCP_PROJECT_ID` — your GCP project ID
- `GCP_SA_KEY` — service account JSON key with Cloud Run Admin + Storage Admin roles

## Environment Variables

| Variable | Description | Required |
|----------|-------------|----------|
| `GEMINI_API_KEY` | Gemini API key (via Secret Manager) | Yes |
| `GEMINI_MODEL` | Model name | No (default: gemini-2.0-flash-exp) |
| `GOOGLE_CLOUD_PROJECT` | GCP project ID | Yes (production) |
| `ENVIRONMENT` | `development` or `production` | No |
| `ALLOWED_ORIGINS` | Comma-separated CORS origins | No (default: *) |

output "backend_url" {
  description = "Cloud Run service URL"
  value       = google_cloud_run_v2_service.backend.uri
}

output "websocket_url" {
  description = "WebSocket endpoint for live sessions"
  value       = "${replace(google_cloud_run_v2_service.backend.uri, "https", "wss")}/ws/session"
}

output "health_check_url" {
  description = "Health check endpoint"
  value       = "${google_cloud_run_v2_service.backend.uri}/health"
}

"""
Logging configuration with Google Cloud Logging integration.
"""

import logging
import os
import sys


def setup_logging():
    """Configure logging for local dev or Google Cloud."""
    log_level = os.environ.get("LOG_LEVEL", "INFO").upper()
    environment = os.environ.get("ENVIRONMENT", "development")

    if environment == "production":
        try:
            import google.cloud.logging
            client = google.cloud.logging.Client()
            client.setup_logging(log_level=getattr(logging, log_level))
            print("Google Cloud Logging initialized")
            return
        except Exception as e:
            print(f"Failed to setup Cloud Logging: {e}. Falling back to stdout.")

    # Local development logging
    logging.basicConfig(
        level=getattr(logging, log_level),
        format="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
        stream=sys.stdout,
    )
    logging.getLogger("uvicorn.access").setLevel(logging.WARNING)

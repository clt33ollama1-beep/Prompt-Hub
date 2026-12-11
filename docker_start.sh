#!/usr/bin/env bash
set -euo pipefail

# Build and start PromptHub with Docker Compose
if docker compose version >/dev/null 2>&1; then
  exec docker compose up --build "$@"
elif command -v docker-compose >/dev/null 2>&1; then
  exec docker-compose up --build "$@"
else
  echo "Error: Docker Compose is not installed." >&2
  exit 1
fi

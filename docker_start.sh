#!/usr/bin/env bash
set -euo pipefail

# Ensure local ./data directory exists and is writable by the container user (UID 1000)
mkdir -p ./data/uploads
if [ "$(id -u)" -eq 0 ]; then
  chown -R 1000:1000 ./data
fi

# Build and start PromptHub with Docker Compose
if docker compose version >/dev/null 2>&1; then
  exec docker compose up --build "$@"
elif command -v docker-compose >/dev/null 2>&1; then
  exec docker-compose up --build "$@"
else
  echo "Error: Docker Compose is not installed." >&2
  exit 1
fi

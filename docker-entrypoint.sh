#!/bin/sh
set -eu

DATA_DIR="${DATA_DIR:-/app/data}"
mkdir -p "$DATA_DIR/uploads"

if [ "$(id -u)" -eq 0 ]; then
  chown -R node:node "$DATA_DIR"
  exec setpriv --reuid="$(id -u node)" --regid="$(id -g node)" --clear-groups "$@"
fi

exec "$@"

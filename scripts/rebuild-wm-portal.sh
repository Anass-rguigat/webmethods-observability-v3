#!/usr/bin/env bash
# Rebuild only the Angular portal image so Docker serves the latest wm-portal sources
# (avoids stale UI when compose reuses an old image layer).
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT/docker"
echo "==> docker compose build --no-cache wm-portal"
docker compose build --no-cache wm-portal
echo "==> docker compose up -d wm-portal"
docker compose up -d wm-portal
PORT="${ANGULAR_PORT:-4200}"
echo ""
echo "=== wm-portal rebuilt ==="
echo "Open:  http://localhost:${PORT}/dashboard"
echo "Then:  hard refresh (Ctrl+F5) or private window so the browser drops an old index.html."

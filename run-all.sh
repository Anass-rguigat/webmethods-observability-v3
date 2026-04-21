#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

echo "=== Building Java modules ==="
mvn clean package -DskipTests -q

echo "=== Starting Docker stack ==="
cd docker
if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi
docker compose up -d --build

echo "=== Waiting for services ==="
sleep 30

echo "=== Health checks (host) ==="
for url in \
  "http://localhost:8090/actuator/health" \
  "http://localhost:9090/-/healthy" \
  "http://localhost:3000/api/health" \
  "http://localhost:${ANGULAR_PORT:-4200}/"; do
  if curl -sf "$url" >/dev/null 2>&1; then
    echo "PASS: $url"
  else
    echo "FAIL: $url"
  fi
done
if curl -sf "http://localhost:3100/ready" >/dev/null 2>&1 \
  || curl -sf "http://localhost:3100/loki/api/v1/status/buildinfo" >/dev/null 2>&1; then
  echo "PASS: Loki ( /ready or buildinfo )"
else
  echo "FAIL: Loki ( /ready or buildinfo )"
fi

echo ""
echo "=== URLs ==="
echo "Angular Portal:  http://localhost:${ANGULAR_PORT:-4200}"
echo "Grafana:         http://localhost:3000 (admin / \${GRAFANA_ADMIN_PASSWORD:-admin})"
echo "Prometheus:      http://localhost:9090"
echo "wm-backend API:  http://localhost:8090/swagger-ui.html"

cd "$ROOT"
echo ""
echo "=== Smoke tests (8 checks; metrics may need ~1–2 min after cold start) ==="
bash ./scripts/smoke-test.sh

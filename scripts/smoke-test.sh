#!/usr/bin/env bash
# Eight production smoke checks against localhost (after ./run-all.sh).
set -u

PASS=0
FAIL=0
FAILED_NAMES=()

ok() {
  echo "PASS  $1"
  PASS=$((PASS + 1))
}

fail() {
  echo "FAIL  $1"
  FAIL=$((FAIL + 1))
  FAILED_NAMES+=("$1")
}

PORTAL="${ANGULAR_PORT:-4200}"

echo "=== wm-observability smoke tests (localhost) ==="

if curl -fsS -o /dev/null "http://localhost:${PORTAL}/"; then
  ok "1. Angular portal (GET /)"
else
  fail "1. Angular portal (GET /)"
fi

if curl -fsS -o /dev/null "http://localhost:8090/actuator/health"; then
  ok "2. wm-backend actuator health"
else
  fail "2. wm-backend actuator health"
fi

if curl -fsS -o /dev/null "http://localhost:9090/-/healthy"; then
  ok "3. Prometheus /-/healthy"
else
  fail "3. Prometheus /-/healthy"
fi

if curl -fsS -o /dev/null "http://localhost:3100/ready" 2>/dev/null \
  || curl -fsS -o /dev/null "http://localhost:3100/loki/api/v1/status/buildinfo"; then
  ok "4. Loki readiness or buildinfo"
else
  fail "4. Loki readiness or buildinfo"
fi

# wm-agent JMX → backend gauges; first scrape can take ~1–2 minutes after cold start.
PROM_OK=0
attempt=0
while [[ $attempt -lt 40 ]]; do
  attempt=$((attempt + 1))
  if QBODY=$(curl -fsS -G "http://localhost:9090/api/v1/query" \
    --data-urlencode "query=wm_is_active_sessions" 2>/dev/null); then
    if echo "$QBODY" | grep -q '"status":"success"' \
      && echo "$QBODY" | grep -q "wm_is_active_sessions"; then
      PROM_OK=1
      break
    fi
  fi
  sleep 5
done
if [[ $PROM_OK -eq 1 ]]; then
  ok "5. Prometheus query wm_is_active_sessions (JMX → backend)"
else
  fail "5. Prometheus query wm_is_active_sessions (no series after ${attempt} tries)"
fi

if QLOKI=$(curl -fsS -G "http://localhost:3100/loki/api/v1/query" \
  --data-urlencode 'query={app="wm-observability"}' 2>/dev/null); then
  if echo "$QLOKI" | grep -q '"status":"success"'; then
    ok "6. Loki query {app=\"wm-observability\"} (HTTP + status)"
  else
    fail "6. Loki query {app=\"wm-observability\"} (bad JSON)"
  fi
else
  fail "6. Loki query {app=\"wm-observability\"} (HTTP error)"
fi

if curl -fsS -o /dev/null "http://localhost:8090/api/analytics/summary"; then
  ok "7. Analytics API GET /api/analytics/summary"
else
  fail "7. Analytics API GET /api/analytics/summary"
fi

if curl -fsS -o /dev/null "http://localhost:8090/api/insights"; then
  ok "8. Insights API GET /api/insights"
else
  fail "8. Insights API GET /api/insights"
fi

echo ""
echo "=== Summary: $PASS passed, $FAIL failed ==="

if [[ $FAIL -gt 0 ]]; then
  echo "Failed tests:"
  for n in "${FAILED_NAMES[@]}"; do
    echo "  - $n"
  done
  echo ""
  echo "Fix: ensure ./run-all.sh completed and containers are healthy."
  echo "      Portal: http://localhost:${PORTAL}  Backend:8090  Prometheus:9090  Loki:3100"
  exit 1
fi

echo "All 8 smoke tests passed."
exit 0

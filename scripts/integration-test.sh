#!/usr/bin/env bash
# End-to-end checks against a running stack (localhost). Starts compose if needed,
# waits 3 minutes for logs/metrics/correlation, then asserts key signals.
set -u

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT/docker" || exit 1

if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi

echo "=== Integration test: run all services (idempotent) ==="
docker compose up -d

echo "=== Waiting 180s for logs, JMX, analytics, correlation ==="
sleep 180

PORTAL="${ANGULAR_PORT:-4200}"
FAILURES=()

pass() { echo "PASS  $1"; }
fail() { echo "FAIL  $1"; FAILURES+=("$1"); }

loki_has_source() {
  local src="$1"
  curl -fsS -G "http://localhost:3100/loki/api/v1/query" \
    --data-urlencode "query={app=\"wm-observability\",source=\"${src}\"}" \
    --data-urlencode "limit=100" 2>/dev/null \
    | python3 -c 'import json,sys
j=json.load(sys.stdin)
if j.get("status")!="success": sys.exit(1)
for st in j.get("data",{}).get("result") or []:
  if st.get("values"): sys.exit(0)
sys.exit(1)' 2>/dev/null
}

# If python3 not available, fall back to coarse grep
loki_has_source_grep() {
  local src="$1"
  local json
  json=$(curl -fsS -G "http://localhost:3100/loki/api/v1/query" \
    --data-urlencode "query={app=\"wm-observability\",source=\"${src}\"}" \
    --data-urlencode "limit=100" 2>/dev/null) || return 1
  echo "$json" | grep -q '"status":"success"' || return 1
  echo "$json" | grep -q '\[\s*"[0-9]\{10,\}"\s*,\s*"' || return 1
}

if command -v python3 >/dev/null 2>&1; then
  for s in IS UM TC; do
    if loki_has_source "$s"; then pass "Loki has ${s} logs"; else fail "Loki has ${s} logs"; fi
  done
else
  for s in IS UM TC; do
    if loki_has_source_grep "$s"; then pass "Loki has ${s} logs (grep heuristic)"; else fail "Loki has ${s} logs"; fi
  done
fi

SUMMARY_JSON=$(curl -fsS "http://localhost:8090/api/analytics/summary" 2>/dev/null || echo "{}")
if echo "$SUMMARY_JSON" | python3 -c 'import json,sys; d=json.load(sys.stdin); sys.exit(0 if d.get("totalLogsLast1h",0)>=1 else 1)' 2>/dev/null; then
  pass "Analytics API returns data (totalLogsLast1h >= 1)"
elif echo "$SUMMARY_JSON" | grep -qE '"totalLogsLast1h"\s*:\s*[1-9]'; then
  pass "Analytics API returns data (totalLogsLast1h >= 1, grep heuristic)"
else
  fail "Analytics API returns data (totalLogsLast1h >= 1)"
fi

INSIGHTS_JSON=$(curl -fsS "http://localhost:8090/api/insights" 2>/dev/null || echo "[]")
if command -v python3 >/dev/null 2>&1 && echo "$INSIGHTS_JSON" | python3 -c 'import json,sys; d=json.load(sys.stdin); sys.exit(0 if isinstance(d,list) and len(d)>=1 else 1)' 2>/dev/null; then
  pass "Insights API returns at least 1 insight"
elif echo "$INSIGHTS_JSON" | grep -q '^\[' && ! echo "$INSIGHTS_JSON" | grep -qE '^\[\s*\]$'; then
  pass "Insights API returns at least 1 insight (grep heuristic)"
else
  fail "Insights API returns at least 1 insight"
fi

STATS_JSON=$(curl -fsS "http://localhost:8090/api/correlation/stats?minutes=180" 2>/dev/null || echo "{}")
if command -v python3 >/dev/null 2>&1 && echo "$STATS_JSON" | python3 -c 'import json,sys; d=json.load(sys.stdin); sys.exit(0 if d.get("totalFlows",0)>=1 else 1)' 2>/dev/null; then
  pass "Correlation flows built (totalFlows >= 1)"
elif echo "$STATS_JSON" | grep -qE '"totalFlows"\s*:\s*[1-9]'; then
  pass "Correlation flows built (totalFlows >= 1, grep heuristic)"
else
  fail "Correlation flows built (totalFlows >= 1)"
fi

if curl -fsS -o /dev/null "http://localhost:${PORTAL}/"; then
  pass "Angular portal serves HTTP 200 on :${PORTAL}"
else
  fail "Angular portal serves HTTP 200 on :${PORTAL}"
fi

echo ""
if [[ ${#FAILURES[@]} -eq 0 ]]; then
  echo "INTEGRATION TEST PASSED"
  exit 0
fi

echo "INTEGRATION TEST FAILED:"
for f in "${FAILURES[@]}"; do
  echo "  - $f"
done
exit 1

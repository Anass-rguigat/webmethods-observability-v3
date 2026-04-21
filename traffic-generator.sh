#!/usr/bin/env bash
set -e
echo "=== WM Traffic Generator ==="
echo "Envoi de requetes vers IS Simulator..."
BASE_URL="http://localhost:8081"
COUNT=0
while true; do
  COUNT=$((COUNT+1))
  CID="WM-$(cat /proc/sys/kernel/random/uuid 2>/dev/null || uuidgen || date +%s%N)"
  curl -s -X POST "$BASE_URL/is/invoke" \
    -H "Content-Type: application/json" \
    -H "X-WM-Correlation-Id: $CID" \
    -d '{"service":"pub.demo:process","caller":"traffic-generator"}' > /dev/null
  echo "[$(date +%H:%M:%S)] Request #$COUNT sent (correlationId: $CID)"
  if [ $((COUNT % 10)) -eq 0 ]; then
    curl -s -X POST "http://localhost:8082/um/consume" \
      -H "Content-Type: application/json" \
      -d '{"queue":"ORDERS_QUEUE"}' > /dev/null
    echo "[$(date +%H:%M:%S)] UM consume triggered"
  fi
  sleep 2
done

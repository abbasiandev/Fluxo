#!/usr/bin/env bash
set -euo pipefail

ACTION="${1:-}"
APP_DIR="${FLUXO_DIR:-/var/www/website/Fluxo}"
ENV_FILE="${APP_DIR}/backend/.env"
LOG_FILE="${FLUXO_CRON_LOG:-/var/log/fluxo-cron.log}"
API_BASE="${FLUXO_API_BASE:-http://127.0.0.1:8002}"

if [[ ! -f "$ENV_FILE" ]]; then
  echo "$(date -u +%FT%TZ) ERROR missing env file: $ENV_FILE" >> "$LOG_FILE"
  exit 1
fi

ADMIN_SECRET="$(grep '^ADMIN_SECRET=' "$ENV_FILE" | cut -d= -f2- | tr -d '\r\n')"
if [[ -z "$ADMIN_SECRET" ]]; then
  echo "$(date -u +%FT%TZ) ERROR empty ADMIN_SECRET" >> "$LOG_FILE"
  exit 1
fi

case "$ACTION" in
  sync-prices)
    ENDPOINT="${API_BASE}/api/v1/admin/prices/sync"
    TIMEOUT=120
    ;;
  dispatch-renewals)
    ENDPOINT="${API_BASE}/api/v1/admin/renewals/dispatch"
    TIMEOUT=60
    ;;
  *)
    echo "Usage: $0 {sync-prices|dispatch-renewals}" >&2
    exit 2
    ;;
esac

TMP_BODY="$(mktemp)"
trap 'rm -f "$TMP_BODY"' EXIT

HTTP_CODE="$(curl -sS -m "$TIMEOUT" -o "$TMP_BODY" -w "%{http_code}" \
  -X POST \
  -H "X-Admin-Key: ${ADMIN_SECRET}" \
  -H "Content-Type: application/json" \
  -d '{}' \
  "$ENDPOINT" || echo "000")"

BODY="$(tr '\n' ' ' < "$TMP_BODY" | cut -c1-400)"
echo "$(date -u +%FT%TZ) [${ACTION}] HTTP=${HTTP_CODE} ${BODY}" >> "$LOG_FILE"

if [[ "$HTTP_CODE" -lt 200 || "$HTTP_CODE" -ge 300 ]]; then
  exit 1
fi

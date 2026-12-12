#!/bin/sh
# Genera la configuración del navegador desde variables de entorno y arranca nginx.
set -eu
escape() { printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'; }
cat > /usr/share/nginx/html/config.js <<CONFIG
window.__UVOLUNTAPP_CONFIG__ = {
  apiBaseUrl: "$(escape "${API_BASE_URL:-/api/v1}")",
  googleClientId: "$(escape "${GOOGLE_CLIENT_ID:-}")"
}
CONFIG
exec nginx -g 'daemon off;'

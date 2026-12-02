#!/usr/bin/env bash
# Monitoreo simple para el servidor (cron cada 5 min):  */5 * * * * /ruta/vigilar.sh >> /ruta/respaldos/vigilar.log 2>&1
# Si la app no responde, la reinicia. Con AGROCONTROL_AVISO_NTFY=<tema-secreto> en .env avisa al celular
# por ntfy.sh (app gratis, sin cuenta; use un tema largo y difícil de adivinar).
set -uo pipefail
cd "$(dirname "$0")"
[ -f .env ] && set -a && . ./.env && set +a
URL="${AGROCONTROL_URL_SALUD:-http://localhost:${AGROCONTROL_APP_PORT:-8080}/api/health/listo}"
avisar() { [ -n "${AGROCONTROL_AVISO_NTFY:-}" ] && curl -fs -m 10 -d "$1" "https://ntfy.sh/${AGROCONTROL_AVISO_NTFY}" >/dev/null; }

if curl -fs -m 10 "$URL" >/dev/null; then exit 0; fi
sleep 20
if curl -fs -m 10 "$URL" >/dev/null; then exit 0; fi
echo "$(date '+%F %T') AgroControl no responde: reiniciando"
avisar "AgroControl no responde en $(hostname). Reiniciando la app."
docker compose restart app
sleep 90
if curl -fs -m 10 "$URL" >/dev/null; then
  avisar "AgroControl volvió a responder."
else
  avisar "AgroControl SIGUE caído en $(hostname). Revisar: docker compose logs app"
fi

#!/usr/bin/env bash
# Restaura un respaldo hecho con respaldar.sh. REEMPLAZA los datos actuales.
# Uso: ./restaurar.sh respaldos/2026-11-23_0200.sql.gz
set -euo pipefail
cd "$(dirname "$0")"
archivo="${1:?Indique el archivo, por ejemplo respaldos/2026-11-23_0200.sql.gz}"
read -r -p "Esto reemplaza TODOS los datos actuales con $archivo. Escriba SI para seguir: " ok
[ "$ok" = "SI" ] || { echo "Cancelado."; exit 1; }
docker compose stop app
gunzip -c "$archivo" | docker compose exec -T db psql -q -U postgres -d agrocontrol -v ON_ERROR_STOP=1
docker compose start app
echo "Restaurado desde $archivo."

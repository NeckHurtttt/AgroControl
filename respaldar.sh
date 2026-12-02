#!/usr/bin/env bash
# Copia de seguridad de la base de datos en respaldos/AAAA-MM-DD_HHMM.sql.gz
# Guarda las últimas 30. Para hacerlo cada noche: crontab -e →  0 2 * * * /ruta/respaldar.sh
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p respaldos
archivo="respaldos/$(date +%F_%H%M).sql.gz"
docker compose exec -T db pg_dump -U postgres -d agrocontrol --clean --if-exists | gzip > "$archivo"
ls -1t respaldos/*.sql.gz | tail -n +31 | xargs -r rm --
echo "Respaldo listo: $archivo ($(du -h "$archivo" | cut -f1))"

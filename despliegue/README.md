# Subir AgroControl a un servidor

Sirve cualquier VPS con Linux y Docker (1–2 GB de RAM alcanzan) y un dominio o subdominio apuntando a su IP.

## 1. Preparar el servidor
```bash
git clone <repo-privado> agrocontrol && cd agrocontrol
```
Abrir solo los puertos 22, 80 y 443 en el firewall del proveedor.

## 2. Crear `.env` (nunca se sube a GitHub)
```bash
cat > .env <<FIN
COMPOSE_FILE=compose.yaml:compose.prod.yaml
AGROCONTROL_DOMINIO=demo.tudominio.com
AGROCONTROL_DB_PASSWORD=$(head -c 32 /dev/urandom | base64 | tr -d '/+=\n')
AGROCONTROL_JWT_SECRET=$(head -c 48 /dev/urandom | base64 | tr -d '/+=\n')
AGROCONTROL_ADMIN_EMAIL=admin@tudominio.com
AGROCONTROL_ADMIN_PASSWORD=$(head -c 12 /dev/urandom | base64 | tr -d '/+=\n')
FIN
chmod 600 .env
```
Anota la contraseña del administrador (`grep ADMIN .env`) y cámbiala al entrar.

## 3. Levantar
```bash
docker compose up -d --build
docker compose logs -f app   # esperar "Started AgroControlApplication"
```
Caddy saca el certificado https solo. Entra en `https://demo.tudominio.com`.

## 4. Respaldos cada noche
```bash
crontab -e
0 2 * * * /ruta/agrocontrol/respaldar.sh >> /ruta/agrocontrol/respaldos/cron.log 2>&1
```
Copia `respaldos/` fuera del servidor de vez en cuando. Para volver a una copia: `./restaurar.sh respaldos/<archivo>.sql.gz`.

## Qué protege esta configuración
- La base y la app no se ven desde internet; solo entra Caddy por https.
- Contraseña de la base, secreto JWT y administrador salen de `.env`; sin ellos no arranca.
- Perfil `produccion`: sin datos ni usuarios demo, sin Swagger, sin trazas de error.
- Login: se bloquea 15 min tras 5 fallos por cuenta (20 por IP).
- La app corre sin root dentro del contenedor.

## Demo pública para productores
La página de inicio (`/conocer`) muestra **"Ver una estancia de ejemplo"** solo si `AGROCONTROL_VISITA_EMAIL` apunta a un usuario **SUPERVISOR activo**: entra sin contraseña y puede mirar casi todo (solo reporta incidencias y notas).

En el servidor real, con clientes:
1. Regístrate en `/registro` como "Estancia de ejemplo" y carga datos creíbles (o impórtalos desde Excel).
2. En Usuarios crea un supervisor, p. ej. `ejemplo@tudominio.com`.
3. Pon `AGROCONTROL_VISITA_EMAIL=ejemplo@tudominio.com` en `.env` y `docker compose up -d`.

Cada estancia está separada, así que la de ejemplo no ve ni mezcla datos de clientes. Para revisarla, mira de vez en cuando las incidencias que dejen los visitantes.

## Opcionales en `.env`
| Variable | Para qué |
|---|---|
| `AGROCONTROL_OPERADOR_TOKEN` | Activa `/operador`: empresas y planes, uso por sección y comentarios del botón Opinar. Mínimo 24 caracteres al azar. |
| `AGROCONTROL_VISITA_EMAIL` | Supervisor de la estancia de ejemplo para el botón de `/conocer` (ver arriba). |
| `ANTHROPIC_API_KEY` | Activa "Pregúntele a AgroControl" (asistente con Claude). Sin ella, el panel no aparece. |
| `AGROCONTROL_PUSH_CONTACTO` | Contacto VAPID de los avisos al celular, p. ej. `mailto:soporte@tudominio.com`. |
| `AGROCONTROL_AVISO_NTFY` | Tema secreto de ntfy.sh para que `vigilar.sh` avise al celular si la app se cae. |

## Monitoreo
- Docker marca la app `unhealthy` si `/api/health/listo` falla (app o base caída).
- `vigilar.sh` en cron cada 5 min reinicia la app si no responde y avisa por ntfy:
  `*/5 * * * * /ruta/agrocontrol/vigilar.sh >> /ruta/agrocontrol/respaldos/vigilar.log 2>&1`

## Cobrar (mientras no haya pasarela de pago)
1. El cliente paga por QR o transferencia.
2. En `https://tu-dominio/operador` (con la clave de operador) elegir el plan y "+1 mes" / "+1 año".
3. Si deja de pagar, al vencer queda en solo lectura (puede ver y exportar, no cargar). "Suspender" lo corta ya.

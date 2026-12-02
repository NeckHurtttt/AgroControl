-- V22 — Trabajo sin señal y avisos al celular.
-- envio_idempotente: el celular manda cada carga con una clave única; si reintenta (porque se cortó
-- la señal antes de recibir la respuesta), el servidor devuelve la misma respuesta sin repetir nada.
CREATE TABLE agrocontrol.envio_idempotente (
    clave        varchar(80) PRIMARY KEY,
    metodo       varchar(8) NOT NULL,
    ruta         varchar(300) NOT NULL,
    estado_http  integer,
    respuesta    text,
    creado_en    timestamp without time zone NOT NULL DEFAULT now(),
    id_empresa   integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa)
);
CREATE INDEX idx_envio_creado ON agrocontrol.envio_idempotente (creado_en);

-- Suscripciones Web Push de cada usuario (un usuario puede tener celular y PC)
CREATE TABLE agrocontrol.suscripcion_push (
    endpoint    varchar(600) PRIMARY KEY,
    p256dh      varchar(200) NOT NULL,
    auth        varchar(100) NOT NULL,
    id_usuario  integer NOT NULL REFERENCES agrocontrol.usuario (id_usuario) ON DELETE CASCADE,
    creada_en   timestamp without time zone NOT NULL DEFAULT now(),
    id_empresa  integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa)
);

-- Qué avisos ya se mandaron (para no repetir)
CREATE TABLE agrocontrol.aviso_enviado (
    clave       varchar(120) PRIMARY KEY,
    enviado_en  timestamp without time zone NOT NULL DEFAULT now()
);

-- Claves VAPID del servidor (se generan una sola vez)
CREATE TABLE agrocontrol.config_sistema (
    clave  varchar(60) PRIMARY KEY,
    valor  text NOT NULL
);

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['envio_idempotente', 'suscripcion_push']
    LOOP
        EXECUTE format('ALTER TABLE agrocontrol.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('CREATE POLICY por_empresa ON agrocontrol.%I TO agrocontrol_app
                            USING (id_empresa = agrocontrol.empresa_actual())
                            WITH CHECK (id_empresa = agrocontrol.empresa_actual())', t);
    END LOOP;
END $$;
-- aviso_enviado y config_sistema solo las usa el servidor (sin usuario): no se dan a agrocontrol_app
REVOKE ALL ON agrocontrol.aviso_enviado, agrocontrol.config_sistema FROM agrocontrol_app;

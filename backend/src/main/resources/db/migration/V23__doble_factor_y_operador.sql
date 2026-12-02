-- V23 — Doble factor (app autenticadora, TOTP) y datos del plan de cada empresa.
ALTER TABLE agrocontrol.usuario
    ADD COLUMN totp_secreto varchar(64),
    ADD COLUMN totp_activo boolean NOT NULL DEFAULT false,
    -- Último paso de 30 s aceptado: el mismo código no sirve dos veces
    ADD COLUMN totp_ultimo_paso bigint;

ALTER TABLE agrocontrol.empresa
    ADD COLUMN plan varchar(20) NOT NULL DEFAULT 'PRUEBA' CHECK (plan IN ('PRUEBA', 'BASICO', 'PRO', 'COOPERATIVA', 'DEMO')),
    ADD COLUMN hectareas_contratadas numeric(10,2),
    ADD COLUMN notas_operador varchar(500);
UPDATE agrocontrol.empresa SET plan = 'DEMO' WHERE prueba_hasta IS NULL;

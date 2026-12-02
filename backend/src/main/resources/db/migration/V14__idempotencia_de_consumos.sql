-- El celular manda una clave por cada consumo: si reintenta sin señal, no se descuenta stock dos veces.
ALTER TABLE agrocontrol.consumo_labor ADD COLUMN clave_idempotencia varchar(64);
CREATE UNIQUE INDEX ux_consumo_labor_clave_idempotencia
    ON agrocontrol.consumo_labor (clave_idempotencia) WHERE clave_idempotencia IS NOT NULL;

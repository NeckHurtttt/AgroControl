-- V15__costos.sql — Cuánto cuesta cada campaña y cuánto deja.
-- El precio de cada compra da el costo promedio del insumo; los gastos que no pasan por el almacén
-- (contratista, alquiler de maquinaria, flete, arriendo, jornales) se cargan aparte por campaña.

ALTER TABLE agrocontrol.movimiento_insumo
    ADD COLUMN precio_unitario_bs numeric(14,4),
    ADD CONSTRAINT movimiento_precio_check CHECK (precio_unitario_bs >= 0);

ALTER TABLE agrocontrol.campana
    ADD COLUMN precio_venta_bs_t numeric(12,2),
    ADD CONSTRAINT campana_precio_venta_check CHECK (precio_venta_bs_t > 0);

CREATE TABLE agrocontrol.gasto_campana (
    id_gasto    bigserial PRIMARY KEY,
    id_campana  integer NOT NULL REFERENCES agrocontrol.campana (id_campana) ON DELETE CASCADE,
    categoria   varchar(20) NOT NULL CHECK (categoria IN
                ('MAQUINARIA','CONTRATISTA','MANO_DE_OBRA','FLETE','ARRIENDO','SEGURO','ASESORIA','OTRO')),
    concepto    varchar(120) NOT NULL,
    monto_bs    numeric(14,2) NOT NULL CHECK (monto_bs > 0),
    fecha       date NOT NULL DEFAULT CURRENT_DATE,
    id_usuario  integer NOT NULL REFERENCES agrocontrol.usuario (id_usuario),
    creado_en   timestamp without time zone NOT NULL DEFAULT now()
);
CREATE INDEX idx_gasto_campana ON agrocontrol.gasto_campana (id_campana);

-- V20 — Plata: tipo de cambio, cuentas por pagar (compras a crédito) y ventas de grano.

CREATE TABLE agrocontrol.tipo_cambio (
    fecha       date NOT NULL,
    bs_por_usd  numeric(10,4) NOT NULL CHECK (bs_por_usd > 0),
    id_empresa  integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa),
    PRIMARY KEY (id_empresa, fecha)
);

CREATE TABLE agrocontrol.cuenta_por_pagar (
    id_cuenta      bigserial PRIMARY KEY,
    proveedor      varchar(120) NOT NULL,
    concepto       varchar(150) NOT NULL,
    monto_bs       numeric(14,2) NOT NULL CHECK (monto_bs > 0),
    pagado_bs      numeric(14,2) NOT NULL DEFAULT 0 CHECK (pagado_bs >= 0),
    vence          date NOT NULL,
    id_movimiento  integer REFERENCES agrocontrol.movimiento_insumo (id_movimiento),
    creada_en      timestamp without time zone NOT NULL DEFAULT now(),
    id_usuario     integer NOT NULL REFERENCES agrocontrol.usuario (id_usuario),
    id_empresa     integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa),
    CONSTRAINT cuenta_pagado_check CHECK (pagado_bs <= monto_bs)
);
CREATE INDEX idx_cuenta_vence ON agrocontrol.cuenta_por_pagar (vence) WHERE pagado_bs < monto_bs;

CREATE TABLE agrocontrol.venta_grano (
    id_venta      bigserial PRIMARY KEY,
    id_campana    integer NOT NULL REFERENCES agrocontrol.campana (id_campana),
    comprador     varchar(120) NOT NULL,
    fecha         date NOT NULL DEFAULT CURRENT_DATE,
    toneladas     numeric(12,3) NOT NULL CHECK (toneladas > 0),
    precio_bs_t   numeric(12,2) NOT NULL CHECK (precio_bs_t > 0),
    -- Descuentos del silo/acopiador por humedad, impurezas, secado, flete
    descuentos_bs numeric(14,2) NOT NULL DEFAULT 0 CHECK (descuentos_bs >= 0),
    documento     varchar(40),
    cobrado       boolean NOT NULL DEFAULT false,
    id_usuario    integer NOT NULL REFERENCES agrocontrol.usuario (id_usuario),
    id_empresa    integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa)
);
CREATE INDEX idx_venta_campana ON agrocontrol.venta_grano (id_campana);

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['tipo_cambio', 'cuenta_por_pagar', 'venta_grano']
    LOOP
        EXECUTE format('CREATE INDEX %I ON agrocontrol.%I (id_empresa)', 'idx_' || t || '_empresa', t);
        EXECUTE format('ALTER TABLE agrocontrol.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('CREATE POLICY por_empresa ON agrocontrol.%I TO agrocontrol_app
                            USING (id_empresa = agrocontrol.empresa_actual())
                            WITH CHECK (id_empresa = agrocontrol.empresa_actual())', t);
    END LOOP;
END $$;

-- Tipo de cambio oficial de referencia para todas las empresas existentes; cada una lo cambia en Finanzas
INSERT INTO agrocontrol.tipo_cambio (fecha, bs_por_usd, id_empresa)
SELECT DATE '2026-01-01', 6.96, id_empresa FROM agrocontrol.empresa;

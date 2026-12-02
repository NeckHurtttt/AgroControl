-- V27 — AgroControl Origen: cada lote de grano que sale del campo lleva un código QR. El comprador lo
-- escanea y ve, sin cuenta, de qué parcela salió, qué se le aplicó y si se respetó la carencia.

-- Datos del producto que pide un comprador o un exportador
ALTER TABLE agrocontrol.insumo
    ADD COLUMN principio_activo varchar(120),
    -- Días mínimos entre la última aplicación y la cosecha (dice la etiqueta del producto)
    ADD COLUMN carencia_dias integer CHECK (carencia_dias BETWEEN 0 AND 365);

-- Carencias de referencia para los agroquímicos de ejemplo (etiquetas típicas en Bolivia)
UPDATE agrocontrol.insumo SET principio_activo = 'Glifosato', carencia_dias = 7
WHERE carencia_dias IS NULL AND upper(nombre) LIKE 'GLIFOSATO%';
UPDATE agrocontrol.insumo SET principio_activo = 'Cipermetrina', carencia_dias = 21
WHERE carencia_dias IS NULL AND upper(nombre) LIKE 'CIPERMETRINA%';

CREATE TABLE agrocontrol.lote_origen (
    id_lote_origen  bigserial PRIMARY KEY,
    -- Lo que va en el QR: al azar, no se puede adivinar ni recorrer
    token           varchar(32) NOT NULL UNIQUE CHECK (token ~ '^[A-Za-z0-9_-]{16,32}$'),
    -- Lo que se imprime en la bolsa o el camión, p. ej. SWT-26-0001
    codigo          varchar(30) NOT NULL,
    id_campana      integer NOT NULL REFERENCES agrocontrol.campana (id_campana),
    toneladas       numeric(12,3) CHECK (toneladas > 0),
    destino         varchar(120),
    mostrar_empresa   boolean NOT NULL DEFAULT true,
    mostrar_ubicacion boolean NOT NULL DEFAULT true,
    -- SHA-256 de lo que se publicó al emitir: si después cambia, la página lo avisa
    huella          char(64) NOT NULL,
    activo          boolean NOT NULL DEFAULT true,
    visitas         integer NOT NULL DEFAULT 0,
    ultima_visita   timestamp without time zone,
    creado_en       timestamp without time zone NOT NULL DEFAULT now(),
    id_usuario      integer NOT NULL REFERENCES agrocontrol.usuario (id_usuario),
    id_empresa      integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa),
    UNIQUE (id_empresa, codigo)
);
CREATE INDEX idx_lote_origen_campana ON agrocontrol.lote_origen (id_campana);
CREATE INDEX idx_lote_origen_empresa ON agrocontrol.lote_origen (id_empresa);
ALTER TABLE agrocontrol.lote_origen ENABLE ROW LEVEL SECURITY;
CREATE POLICY por_empresa ON agrocontrol.lote_origen TO agrocontrol_app
    USING (id_empresa = agrocontrol.empresa_actual())
    WITH CHECK (id_empresa = agrocontrol.empresa_actual());

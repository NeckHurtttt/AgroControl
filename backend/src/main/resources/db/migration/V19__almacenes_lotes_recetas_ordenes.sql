-- V19 — Almacén: varios depósitos (galpón, tanque de diésel, oficina en la ciudad) con traspasos,
-- lotes con vencimiento, recetas de aplicación por hectárea y órdenes de trabajo con firma.

CREATE TABLE agrocontrol.almacen (
    id_almacen  bigserial PRIMARY KEY,
    nombre      varchar(80) NOT NULL,
    tipo        varchar(10) NOT NULL DEFAULT 'GALPON' CHECK (tipo IN ('GALPON','TANQUE','CIUDAD','OTRO')),
    principal   boolean NOT NULL DEFAULT false,
    activo      boolean NOT NULL DEFAULT true,
    id_empresa  integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa)
);
CREATE UNIQUE INDEX uq_almacen_principal ON agrocontrol.almacen (id_empresa) WHERE principal;
INSERT INTO agrocontrol.almacen (nombre, tipo, principal, id_empresa)
SELECT 'Almacén principal', 'GALPON', true, id_empresa FROM agrocontrol.empresa;

CREATE FUNCTION agrocontrol.almacen_principal() RETURNS bigint
    LANGUAGE sql STABLE
    AS $$ SELECT id_almacen FROM agrocontrol.almacen WHERE principal AND id_empresa = agrocontrol.empresa_actual() $$;
GRANT EXECUTE ON FUNCTION agrocontrol.almacen_principal() TO agrocontrol_app;

-- Cada movimiento queda en un almacén; lo que la app ya registraba (sin elegir) va al principal
ALTER TABLE agrocontrol.movimiento_insumo ADD COLUMN id_almacen bigint REFERENCES agrocontrol.almacen (id_almacen);
UPDATE agrocontrol.movimiento_insumo m SET id_almacen = a.id_almacen
FROM agrocontrol.almacen a WHERE a.principal AND a.id_empresa = m.id_empresa;
ALTER TABLE agrocontrol.movimiento_insumo ALTER COLUMN id_almacen SET DEFAULT agrocontrol.almacen_principal();

ALTER TABLE agrocontrol.movimiento_insumo DROP CONSTRAINT movimiento_insumo_origen_check;
ALTER TABLE agrocontrol.movimiento_insumo ADD CONSTRAINT movimiento_insumo_origen_check
    CHECK (origen IN ('MANUAL', 'CONSUMO', 'ANULACION', 'AJUSTE', 'TRASPASO'));

-- Una anulación devuelve el stock al mismo almacén del que salió (la app no lo indica)
CREATE FUNCTION agrocontrol.anulacion_mismo_almacen() RETURNS trigger
    LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.id_movimiento_anulado IS NOT NULL THEN
        SELECT id_almacen INTO NEW.id_almacen FROM agrocontrol.movimiento_insumo
        WHERE id_movimiento = NEW.id_movimiento_anulado;
    END IF;
    RETURN NEW;
END $$;
CREATE TRIGGER anulacion_mismo_almacen BEFORE INSERT ON agrocontrol.movimiento_insumo
    FOR EACH ROW EXECUTE FUNCTION agrocontrol.anulacion_mismo_almacen();

CREATE TABLE agrocontrol.lote_insumo (
    id_lote        bigserial PRIMARY KEY,
    id_insumo      integer NOT NULL REFERENCES agrocontrol.insumo (id_insumo),
    id_almacen     bigint REFERENCES agrocontrol.almacen (id_almacen),
    codigo         varchar(40),
    vencimiento    date NOT NULL,
    cantidad       numeric(12,2) NOT NULL CHECK (cantidad > 0),
    id_movimiento  integer REFERENCES agrocontrol.movimiento_insumo (id_movimiento),
    id_empresa     integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa)
);
CREATE INDEX idx_lote_vencimiento ON agrocontrol.lote_insumo (vencimiento);

CREATE TABLE agrocontrol.receta (
    id_receta   bigserial PRIMARY KEY,
    nombre      varchar(100) NOT NULL,
    tipo_labor  varchar(60),
    id_cultivo  integer REFERENCES agrocontrol.cultivo (id_cultivo),
    notas       varchar(300),
    activa      boolean NOT NULL DEFAULT true,
    id_empresa  integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa)
);

CREATE TABLE agrocontrol.receta_item (
    id_receta    bigint NOT NULL REFERENCES agrocontrol.receta (id_receta) ON DELETE CASCADE,
    id_insumo    integer NOT NULL REFERENCES agrocontrol.insumo (id_insumo),
    dosis_por_ha numeric(12,4) NOT NULL CHECK (dosis_por_ha > 0),
    id_empresa   integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa),
    PRIMARY KEY (id_receta, id_insumo)
);

CREATE TABLE agrocontrol.orden_trabajo (
    id_labor        integer PRIMARY KEY REFERENCES agrocontrol.labor (id_labor) ON DELETE CASCADE,
    id_receta       bigint REFERENCES agrocontrol.receta (id_receta),
    hectareas       numeric(10,2) CHECK (hectareas > 0),
    instrucciones   varchar(1000),
    -- Firma dibujada en el celular (PNG en data URL) y quién firmó
    firma           text CHECK (length(firma) <= 300000),
    firmado_por     varchar(100),
    receta_aplicada boolean NOT NULL DEFAULT false,
    cerrada_en      timestamp without time zone,
    id_usuario_cierre integer REFERENCES agrocontrol.usuario (id_usuario),
    id_empresa      integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa)
);

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['almacen', 'lote_insumo', 'receta', 'receta_item', 'orden_trabajo']
    LOOP
        EXECUTE format('CREATE INDEX %I ON agrocontrol.%I (id_empresa)', 'idx_' || t || '_empresa', t);
        EXECUTE format('ALTER TABLE agrocontrol.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('CREATE POLICY por_empresa ON agrocontrol.%I TO agrocontrol_app
                            USING (id_empresa = agrocontrol.empresa_actual())
                            WITH CHECK (id_empresa = agrocontrol.empresa_actual())', t);
    END LOOP;
END $$;

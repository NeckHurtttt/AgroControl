-- V17__multiempresa.sql — Una sola instalación para muchas empresas (estancias, cooperativas).
-- Cada fila lleva id_empresa y Postgres filtra solo (Row Level Security): aunque una consulta
-- se olvide del filtro, nunca devuelve datos de otra empresa.
--
-- Cómo se usa: la app, en cada conexión de un usuario logueado, hace
--   SELECT set_config('app.empresa', '<id>', false); SET ROLE agrocontrol_app;
-- agrocontrol_app no es superusuario, así que las políticas se le aplican.
-- Sin empresa (login, registro, migraciones) la conexión sigue como dueño y no se filtra.

CREATE TABLE agrocontrol.empresa (
    id_empresa    serial PRIMARY KEY,
    nombre        varchar(120) NOT NULL,
    creada_en     timestamp without time zone NOT NULL DEFAULT now(),
    -- Fin de la prueba gratis; null = sin límite (clientes que ya pagan o la demo)
    prueba_hasta  date,
    activa        boolean NOT NULL DEFAULT true
);
INSERT INTO agrocontrol.empresa (id_empresa, nombre) VALUES (1, 'Empresa principal');
SELECT setval('agrocontrol.empresa_id_empresa_seq', 1);

-- Rol sin login al que la app cambia en cada conexión
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'agrocontrol_app') THEN
        CREATE ROLE agrocontrol_app NOLOGIN;
    END IF;
END $$;
GRANT agrocontrol_app TO CURRENT_USER;
GRANT USAGE ON SCHEMA agrocontrol TO agrocontrol_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA agrocontrol TO agrocontrol_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA agrocontrol TO agrocontrol_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA agrocontrol GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO agrocontrol_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA agrocontrol GRANT USAGE, SELECT ON SEQUENCES TO agrocontrol_app;

-- Empresa de la conexión; sin valor, la principal (pruebas y tareas internas que corren como dueño)
CREATE FUNCTION agrocontrol.empresa_actual() RETURNS integer
    LANGUAGE sql STABLE
    AS $$ SELECT coalesce(nullif(current_setting('app.empresa', true), '')::integer, 1) $$;
GRANT EXECUTE ON FUNCTION agrocontrol.empresa_actual() TO agrocontrol_app;

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['usuario', 'predio', 'parcela', 'cultivo', 'campana', 'labor', 'asignacion_labor',
                             'insumo', 'insumo_equivalencia', 'movimiento_insumo', 'consumo_labor', 'cosecha',
                             'incidencia', 'incidencia_foto', 'bitacora_campo', 'auditoria', 'gasto_campana']
    LOOP
        EXECUTE format('ALTER TABLE agrocontrol.%I ADD COLUMN id_empresa integer NOT NULL DEFAULT 1
                            REFERENCES agrocontrol.empresa (id_empresa)', t);
        EXECUTE format('ALTER TABLE agrocontrol.%I ALTER COLUMN id_empresa SET DEFAULT agrocontrol.empresa_actual()', t);
        EXECUTE format('CREATE INDEX %I ON agrocontrol.%I (id_empresa)', 'idx_' || t || '_empresa', t);
        EXECUTE format('ALTER TABLE agrocontrol.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('CREATE POLICY por_empresa ON agrocontrol.%I TO agrocontrol_app
                            USING (id_empresa = agrocontrol.empresa_actual())
                            WITH CHECK (id_empresa = agrocontrol.empresa_actual())', t);
    END LOOP;
END $$;

-- Lo que era único en toda la base pasa a ser único dentro de cada empresa (el email sigue siendo global: es el login)
ALTER TABLE agrocontrol.cultivo DROP CONSTRAINT cultivo_nombre_key;
ALTER TABLE agrocontrol.cultivo ADD CONSTRAINT cultivo_empresa_nombre_key UNIQUE (id_empresa, nombre);
DROP INDEX agrocontrol.uq_insumo_codigo_marca;
CREATE UNIQUE INDEX uq_insumo_codigo_marca
    ON agrocontrol.insumo (id_empresa, upper(codigo), upper(coalesce(marca, '')))
    WHERE codigo IS NOT NULL;

GRANT SELECT ON agrocontrol.empresa TO agrocontrol_app;
ALTER TABLE agrocontrol.empresa ENABLE ROW LEVEL SECURITY;
CREATE POLICY propia ON agrocontrol.empresa TO agrocontrol_app USING (id_empresa = agrocontrol.empresa_actual());

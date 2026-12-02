-- V25 — Saber qué se usa y escuchar a los productores.
-- uso_pantalla: una fila por persona, sección y día (cuántas veces entró); no guarda qué datos miró.
CREATE TABLE agrocontrol.uso_pantalla (
    id_empresa  integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa),
    id_usuario  integer NOT NULL REFERENCES agrocontrol.usuario (id_usuario) ON DELETE CASCADE,
    seccion     varchar(40) NOT NULL,
    dia         date NOT NULL DEFAULT current_date,
    visitas     integer NOT NULL DEFAULT 1,
    PRIMARY KEY (id_empresa, id_usuario, seccion, dia)
);
CREATE INDEX idx_uso_dia ON agrocontrol.uso_pantalla (dia);

-- Comentarios que mandan desde el botón "Opinar"
CREATE TABLE agrocontrol.comentario (
    id_comentario serial PRIMARY KEY,
    id_empresa    integer NOT NULL DEFAULT agrocontrol.empresa_actual() REFERENCES agrocontrol.empresa (id_empresa),
    id_usuario    integer REFERENCES agrocontrol.usuario (id_usuario) ON DELETE SET NULL,
    tipo          varchar(12) NOT NULL CHECK (tipo IN ('IDEA', 'PROBLEMA', 'ME_GUSTA')),
    texto         varchar(1000) NOT NULL,
    pantalla      varchar(120),
    creado_en     timestamp without time zone NOT NULL DEFAULT now(),
    leido         boolean NOT NULL DEFAULT false
);

DO $$
DECLARE
    t text;
BEGIN
    FOREACH t IN ARRAY ARRAY['uso_pantalla', 'comentario']
    LOOP
        EXECUTE format('ALTER TABLE agrocontrol.%I ENABLE ROW LEVEL SECURITY', t);
        EXECUTE format('CREATE POLICY por_empresa ON agrocontrol.%I TO agrocontrol_app
                            USING (id_empresa = agrocontrol.empresa_actual())
                            WITH CHECK (id_empresa = agrocontrol.empresa_actual())', t);
    END LOOP;
END $$;

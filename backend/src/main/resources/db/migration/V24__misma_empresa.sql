-- V24 — Una fila nunca puede apuntar a datos de otra empresa.
-- Las claves foráneas de Postgres se verifican sin RLS, así que sin esto se podía guardar, por ejemplo,
-- un jornal con la campaña de otra empresa (no se veía nada ajeno, pero quedaba un vínculo incorrecto).
-- Un trigger genérico por cada clave foránea entre tablas con id_empresa compara las dos empresas.

CREATE FUNCTION agrocontrol.verificar_misma_empresa() RETURNS trigger
    LANGUAGE plpgsql SECURITY DEFINER
    SET search_path = agrocontrol, pg_temp
    AS $$
DECLARE
    columna text := TG_ARGV[0];
    tabla   text := TG_ARGV[1];
    destino text := TG_ARGV[2];
    valor   text := to_jsonb(NEW) ->> columna;
    suya    integer;
BEGIN
    IF valor IS NULL THEN
        RETURN NEW;
    END IF;
    EXECUTE format('SELECT id_empresa FROM agrocontrol.%I WHERE %I::text = $1', tabla, destino) INTO suya USING valor;
    IF suya IS NOT NULL AND suya <> NEW.id_empresa THEN
        RAISE EXCEPTION 'El registro referido (%.%) no existe', tabla, destino USING ERRCODE = 'foreign_key_violation';
    END IF;
    RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION agrocontrol.verificar_misma_empresa() FROM PUBLIC;

DO $$
DECLARE
    fk record;
BEGIN
    FOR fk IN
        SELECT c.conname, src.relname AS tabla, a.attname AS columna, dst.relname AS ref_tabla, b.attname AS ref_columna
        FROM pg_constraint c
        JOIN pg_class src ON src.oid = c.conrelid
        JOIN pg_class dst ON dst.oid = c.confrelid
        JOIN pg_namespace n ON n.oid = src.relnamespace AND n.nspname = 'agrocontrol'
        JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1]
        JOIN pg_attribute b ON b.attrelid = c.confrelid AND b.attnum = c.confkey[1]
        WHERE c.contype = 'f' AND array_length(c.conkey, 1) = 1 AND dst.relname <> 'empresa'
          AND EXISTS (SELECT 1 FROM pg_attribute x WHERE x.attrelid = c.conrelid AND x.attname = 'id_empresa' AND NOT x.attisdropped)
          AND EXISTS (SELECT 1 FROM pg_attribute x WHERE x.attrelid = c.confrelid AND x.attname = 'id_empresa' AND NOT x.attisdropped)
    LOOP
        EXECUTE format('CREATE TRIGGER %I BEFORE INSERT OR UPDATE OF %I ON agrocontrol.%I
                            FOR EACH ROW EXECUTE FUNCTION agrocontrol.verificar_misma_empresa(%L, %L, %L)',
                       left('misma_empresa_' || fk.conname, 63), fk.columna, fk.tabla, fk.columna, fk.ref_tabla, fk.ref_columna);
    END LOOP;
END $$;

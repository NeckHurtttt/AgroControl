-- V21 — Dónde está cada cosa: contorno y centro de cada parcela, GPS de las fotos de incidencias
-- y un mapa de plagas por zona compartido entre empresas sin decir de quién es cada reporte.

ALTER TABLE agrocontrol.parcela
    ADD COLUMN latitud  numeric(9,6) CHECK (latitud BETWEEN -90 AND 90),
    ADD COLUMN longitud numeric(9,6) CHECK (longitud BETWEEN -180 AND 180),
    -- Polígono como lista JSON de [lat, lng]
    ADD COLUMN contorno text CHECK (length(contorno) <= 200000);

ALTER TABLE agrocontrol.incidencia_foto
    ADD COLUMN latitud  numeric(9,6) CHECK (latitud BETWEEN -90 AND 90),
    ADD COLUMN longitud numeric(9,6) CHECK (longitud BETWEEN -180 AND 180);

-- Plagas y enfermedades de los últimos días por cuadro de ~11 km, de TODAS las empresas.
-- Solo devuelve cuadros con reportes de al menos 2 empresas distintas: nadie puede deducir
-- de quién es un reporte. Corre como dueño (SECURITY DEFINER) porque cruza empresas.
CREATE FUNCTION agrocontrol.plagas_por_zona(dias integer)
    RETURNS TABLE (latitud numeric, longitud numeric, tipo varchar, reportes bigint, empresas bigint)
    LANGUAGE sql STABLE SECURITY DEFINER
    SET search_path = agrocontrol, pg_temp
    AS $$
    SELECT round(p.latitud, 1) AS latitud, round(p.longitud, 1) AS longitud, i.tipo,
           count(*) AS reportes, count(DISTINCT i.id_empresa) AS empresas
    FROM agrocontrol.incidencia i JOIN agrocontrol.parcela p ON p.id_parcela = i.id_parcela
    WHERE p.latitud IS NOT NULL AND i.tipo IN ('PLAGA', 'ENFERMEDAD', 'MALEZA')
      AND i.fecha >= now() - make_interval(days => least(greatest(dias, 1), 90))
    GROUP BY 1, 2, 3
    HAVING count(DISTINCT i.id_empresa) >= 2
$$;
REVOKE ALL ON FUNCTION agrocontrol.plagas_por_zona(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION agrocontrol.plagas_por_zona(integer) TO agrocontrol_app;

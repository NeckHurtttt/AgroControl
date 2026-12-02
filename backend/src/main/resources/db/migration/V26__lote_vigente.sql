-- V26 — Cuánto queda de cada lote. Las salidas no dicen de qué lote salen, así que se asume
-- "primero vence, primero sale": el stock actual de cada insumo en cada almacén pertenece
-- a los lotes que vencen más tarde. Un lote ya consumido deja de avisar que vence.
-- security_invoker: la vista corre con los permisos de quien consulta, así aplica la política por empresa.
CREATE VIEW agrocontrol.lote_vigente WITH (security_invoker = true) AS
WITH stock AS (
    SELECT id_insumo, id_almacen, sum(CASE tipo WHEN 'ENTRADA' THEN cantidad ELSE -cantidad END) AS cantidad
    FROM agrocontrol.movimiento_insumo
    GROUP BY id_insumo, id_almacen
), lotes AS (
    SELECT l.*,
           coalesce(sum(l.cantidad) OVER (PARTITION BY l.id_insumo, l.id_almacen ORDER BY l.vencimiento DESC, l.id_lote DESC
                                          ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING), 0) AS posteriores
    FROM agrocontrol.lote_insumo l
)
SELECT lotes.id_lote, lotes.id_insumo, lotes.id_almacen, lotes.codigo, lotes.vencimiento, lotes.id_empresa,
       lotes.cantidad AS cantidad_inicial,
       least(lotes.cantidad, greatest(0, coalesce(s.cantidad, 0) - lotes.posteriores)) AS queda
FROM lotes
LEFT JOIN stock s ON s.id_insumo = lotes.id_insumo AND s.id_almacen IS NOT DISTINCT FROM lotes.id_almacen;

GRANT SELECT ON agrocontrol.lote_vigente TO agrocontrol_app;

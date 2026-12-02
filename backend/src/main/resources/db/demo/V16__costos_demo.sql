-- Precios de ejemplo (Bs, nov-2026) y una campaña de soya con costos completos para la demo.

UPDATE agrocontrol.movimiento_insumo m SET precio_unitario_bs = p.precio
FROM (VALUES
    ('Semilla de soya certificada', 6.50),
    ('Urea 46%',                    4.80),
    ('Glifosato 48%',              38.00),
    ('Diésel',                      9.80),
    ('Gasolina especial',           6.96),
    ('Aceite de motor 15W-40',     45.00),
    ('Grasa multipropósito',       32.00),
    ('Filtro de aceite (tractor)',180.00),
    ('Filtro de combustible',     150.00),
    ('Punta de pulverizadora',     25.00)
) AS p(nombre, precio)
JOIN agrocontrol.insumo i ON i.nombre = p.nombre
WHERE m.id_insumo = i.id_insumo AND m.tipo = 'ENTRADA';

-- Lo que usaron la siembra y la fumigación de la soya (con su salida de almacén, como lo haría la app)
CREATE TEMP TABLE consumo_demo (tipo text, insumo text, cantidad numeric) ON COMMIT DROP;
INSERT INTO consumo_demo VALUES
    ('SIEMBRA',    'Semilla de soya certificada', 600),
    ('SIEMBRA',    'Diésel',                      90),
    ('FUMIGACION', 'Glifosato 48%',               10),
    ('FUMIGACION', 'Diésel',                      30);

WITH nuevos AS (
    INSERT INTO agrocontrol.consumo_labor (id_labor, id_insumo, cantidad, fecha)
    SELECT l.id_labor, i.id_insumo, d.cantidad, l.fecha_ejecucion
    FROM consumo_demo d
    JOIN agrocontrol.insumo i ON i.nombre = d.insumo
    JOIN agrocontrol.labor l ON l.tipo = d.tipo
    JOIN agrocontrol.campana c ON c.id_campana = l.id_campana AND c.fecha_inicio = DATE '2026-01-10'
    JOIN agrocontrol.cultivo cu ON cu.id_cultivo = c.id_cultivo AND cu.nombre = 'Soya'
    RETURNING id_consumo, id_insumo, cantidad, fecha
)
INSERT INTO agrocontrol.movimiento_insumo (id_insumo, tipo, cantidad, motivo, id_usuario, fecha, origen, id_consumo)
SELECT n.id_insumo, 'SALIDA', n.cantidad, 'Consumo en labor',
       (SELECT id_usuario FROM agrocontrol.usuario WHERE email = 'jefe@agrocontrol.com'), n.fecha, 'CONSUMO', n.id_consumo
FROM nuevos n;

UPDATE agrocontrol.insumo i SET stock_actual = i.stock_actual - s.total
FROM (SELECT ins.id_insumo, sum(d.cantidad) AS total
      FROM consumo_demo d JOIN agrocontrol.insumo ins ON ins.nombre = d.insumo GROUP BY ins.id_insumo) s
WHERE i.id_insumo = s.id_insumo;

-- Gastos fuera del almacén y precio de venta de esa campaña
INSERT INTO agrocontrol.gasto_campana (id_campana, categoria, concepto, monto_bs, fecha, id_usuario)
SELECT c.id_campana, g.categoria, g.concepto, g.monto, g.fecha,
       (SELECT id_usuario FROM agrocontrol.usuario WHERE email = 'jefe@agrocontrol.com')
FROM (VALUES
    ('ARRIENDO',     'Arriendo de 45 ha (campaña de verano)', 31320.00, DATE '2026-01-05'),
    ('MAQUINARIA',   'Alquiler de sembradora, 45 ha',          5400.00, DATE '2026-01-11'),
    ('MANO_DE_OBRA', 'Jornales de siembra y fumigación',       3200.00, DATE '2026-02-21'),
    ('CONTRATISTA',  'Fumigaciones aplicadas por contratista', 20250.00, DATE '2026-03-20'),
    ('CONTRATISTA',  'Cosecha con contratista, 45 ha',        15750.00, DATE '2026-05-14'),
    ('FLETE',        'Flete de 135 t al silo',                 8100.00, DATE '2026-05-15')
) AS g(categoria, concepto, monto, fecha)
CROSS JOIN agrocontrol.campana c
JOIN agrocontrol.cultivo cu ON cu.id_cultivo = c.id_cultivo
WHERE cu.nombre = 'Soya' AND c.fecha_inicio = DATE '2026-01-10';

UPDATE agrocontrol.campana c SET precio_venta_bs_t = 2800.00
FROM agrocontrol.cultivo cu
WHERE cu.id_cultivo = c.id_cultivo AND cu.nombre = 'Soya' AND c.fecha_inicio = DATE '2026-01-10';

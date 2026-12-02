-- Contornos de ejemplo cerca de Montero y Warnes para que el mapa y el clima tengan algo que mostrar.
UPDATE agrocontrol.parcela p SET contorno = v.contorno, latitud = v.lat, longitud = v.lng
FROM (VALUES
    ('Fundo San José', 'P-01', '[[-17.330,-63.250],[-17.330,-63.244],[-17.336,-63.244],[-17.336,-63.250]]', -17.333, -63.247),
    ('Fundo San José', 'P-02', '[[-17.330,-63.243],[-17.330,-63.238],[-17.335,-63.238],[-17.335,-63.243]]', -17.3325, -63.2405),
    ('Fundo Las Palmeras', 'P-01', '[[-17.405,-63.170],[-17.405,-63.163],[-17.411,-63.163],[-17.411,-63.170]]', -17.408, -63.1665),
    ('Predio El Retiro', 'P-01', '[[-17.512,-63.150],[-17.512,-63.144],[-17.518,-63.144],[-17.518,-63.150]]', -17.515, -63.147)
) AS v(predio, codigo, contorno, lat, lng)
JOIN agrocontrol.predio pr ON pr.nombre = v.predio
WHERE p.id_predio = pr.id_predio AND p.codigo = v.codigo;

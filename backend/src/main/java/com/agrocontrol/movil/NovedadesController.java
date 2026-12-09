package com.agrocontrol.movil;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Novedades en vivo para la app móvil (long polling): el celular pregunta "¿hay algo después del cambio N?"
 * y el servidor espera hasta {@code espera} segundos a que aparezca. Así lo que sube un celular le llega
 * al otro en ~1 s, sin WebSockets ni librerías extra, y la respuesta dice QUIÉN lo hizo.
 *
 * Lee la tabla de auditoría: Postgres la filtra por empresa (RLS de V17), así que nadie ve cambios de
 * otra estancia. Solo se exponen entidades que cualquier rol ya puede consultar, y nunca el detalle.
 */
@RestController
@RequestMapping("/api/novedades")
public class NovedadesController {

    static final List<String> ENTIDADES = List.of("PREDIO", "PARCELA", "INCIDENCIA", "INSUMO", "CULTIVO",
            "CAMPANA", "COSECHA", "MOVIMIENTO_INSUMO", "ORDEN_TRABAJO");
    static final int ESPERA_MAXIMA = 25;
    private static final long PASO_MS = 1000;
    // Lista fija del código (no viene del usuario): se puede escribir en el SQL sin riesgo de inyección.
    private static final String EN_ENTIDADES = String.join(",", ENTIDADES.stream().map(e -> "'" + e + "'").toList());

    private final JdbcTemplate jdbc;

    public NovedadesController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public record Novedad(Long id, String entidad, Long idEntidad, String accion, Long usuarioId, String usuario,
                          LocalDateTime fecha) {
    }

    public record Respuesta(long ultimo, List<Novedad> cambios) {
    }

    @GetMapping
    public Respuesta novedades(@RequestParam(required = false) Long desde,
                               @RequestParam(defaultValue = "0") int espera) throws InterruptedException {
        // Primera llamada: solo el punto de partida, para no avisar de lo que ya existía.
        if (desde == null) {
            return new Respuesta(ultimoId(), List.of());
        }
        long limite = System.currentTimeMillis() + Math.min(Math.max(espera, 0), ESPERA_MAXIMA) * 1000L;
        while (true) {
            List<Novedad> cambios = despuesDe(desde);
            if (!cambios.isEmpty()) {
                return new Respuesta(cambios.get(cambios.size() - 1).id(), cambios);
            }
            if (System.currentTimeMillis() + PASO_MS > limite) {
                return new Respuesta(desde, List.of());
            }
            Thread.sleep(PASO_MS); // la conexión ya volvió al pool: esperar no ocupa la base
        }
    }

    private long ultimoId() {
        Long ultimo = jdbc.queryForObject("SELECT coalesce(max(id_auditoria), 0) FROM agrocontrol.auditoria", Long.class);
        return ultimo == null ? 0 : ultimo;
    }

    private List<Novedad> despuesDe(long desde) {
        return jdbc.query(("""
                SELECT a.id_auditoria, a.entidad, a.id_entidad, a.accion, a.id_usuario, u.nombre, a.fecha
                FROM agrocontrol.auditoria a
                LEFT JOIN agrocontrol.usuario u ON u.id_usuario = a.id_usuario
                WHERE a.id_auditoria > ? AND a.entidad IN (%s)
                ORDER BY a.id_auditoria
                LIMIT 20""").formatted(EN_ENTIDADES),
                (rs, i) -> new Novedad(rs.getLong(1), rs.getString(2), rs.getLong(3), rs.getString(4),
                        rs.getObject(5) == null ? null : rs.getLong(5), rs.getString(6),
                        rs.getTimestamp(7).toLocalDateTime()),
                desde);
    }
}

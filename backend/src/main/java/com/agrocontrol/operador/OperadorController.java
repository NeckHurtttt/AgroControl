package com.agrocontrol.operador;

import com.agrocontrol.shared.domain.RecursoNoEncontradoException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * Panel del dueño de AgroControl (no de una estancia): ver todas las empresas y activar su plan cuando pagan
 * (por ahora por QR o transferencia, a mano). Sin AGROCONTROL_OPERADOR_TOKEN en el servidor, no existe (404).
 * Corre sin usuario logueado, como dueño de la base: ve todas las empresas.
 */
@RestController
@RequestMapping("/api/operador")
public class OperadorController {

    public record CambioPlan(@Pattern(regexp = "PRUEBA|BASICO|PRO|COOPERATIVA|DEMO") String plan, LocalDate vigenteHasta,
                             Boolean activa, BigDecimal hectareasContratadas, @Size(max = 500) String notas) {
    }

    private final JdbcTemplate jdbc;
    private final String token;

    public OperadorController(JdbcTemplate jdbc, @Value("${agrocontrol.operador.token:}") String token) {
        this.jdbc = jdbc;
        this.token = token;
    }

    private void autorizar(HttpServletRequest req) {
        if (token == null || token.length() < 24) throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        String enviado = req.getHeader("X-Operador-Token");
        if (enviado == null || !MessageDigest.isEqual(token.getBytes(StandardCharsets.UTF_8), enviado.getBytes(StandardCharsets.UTF_8))) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Clave de operador incorrecta");
        }
    }

    @GetMapping("/empresas")
    @Transactional(readOnly = true)
    public List<Map<String, Object>> empresas(HttpServletRequest req) {
        autorizar(req);
        jdbc.execute("RESET ROLE");
        return jdbc.queryForList("""
                SELECT e.id_empresa AS id, e.nombre, e.plan, e.prueba_hasta AS "vigenteHasta", e.activa, e.creada_en AS "creadaEn",
                       e.hectareas_contratadas AS "hectareasContratadas", e.notas_operador AS notas,
                       (SELECT count(*) FROM agrocontrol.usuario u WHERE u.id_empresa = e.id_empresa) AS usuarios,
                       (SELECT u.email FROM agrocontrol.usuario u JOIN agrocontrol.rol r USING (id_rol)
                        WHERE u.id_empresa = e.id_empresa AND r.nombre = 'ADMINISTRADOR' ORDER BY u.id_usuario LIMIT 1) AS contacto,
                       (SELECT coalesce(sum(area_ha), 0) FROM agrocontrol.parcela p WHERE p.id_empresa = e.id_empresa) AS hectareas,
                       (SELECT max(fecha) FROM agrocontrol.auditoria a WHERE a.id_empresa = e.id_empresa) AS "ultimoUso"
                FROM agrocontrol.empresa e ORDER BY e.creada_en DESC""");
    }

    @PutMapping("/empresas/{id}")
    @Transactional
    public Map<String, Object> cambiar(@PathVariable Long id, @Valid @RequestBody CambioPlan c, HttpServletRequest req) {
        autorizar(req);
        jdbc.execute("RESET ROLE");
        int filas = jdbc.update("""
                UPDATE agrocontrol.empresa SET plan = coalesce(?, plan), prueba_hasta = ?, activa = coalesce(?, activa),
                       hectareas_contratadas = coalesce(?, hectareas_contratadas), notas_operador = coalesce(?, notas_operador)
                WHERE id_empresa = ?""", c.plan(), c.vigenteHasta(), c.activa(), c.hectareasContratadas(), c.notas(), id);
        if (filas == 0) throw new RecursoNoEncontradoException("No existe la empresa " + id);
        return jdbc.queryForMap("SELECT id_empresa AS id, plan, prueba_hasta AS \"vigenteHasta\", activa FROM agrocontrol.empresa WHERE id_empresa = ?", id);
    }

    /** Uso de los últimos días: qué secciones abren, cuántas empresas y personas entran. */
    @GetMapping("/uso")
    @Transactional(readOnly = true)
    public Map<String, Object> uso(HttpServletRequest req, @org.springframework.web.bind.annotation.RequestParam(defaultValue = "30") int dias) {
        autorizar(req);
        jdbc.execute("RESET ROLE");
        int d = Math.max(1, Math.min(dias, 365));
        List<Map<String, Object>> secciones = jdbc.queryForList("""
                SELECT seccion, sum(visitas) AS visitas, count(DISTINCT id_usuario) AS personas, count(DISTINCT id_empresa) AS empresas
                FROM agrocontrol.uso_pantalla WHERE dia > current_date - ? GROUP BY seccion ORDER BY visitas DESC""", d);
        Map<String, Object> totales = jdbc.queryForMap("""
                SELECT count(DISTINCT id_empresa) AS empresas, count(DISTINCT id_usuario) AS personas,
                       count(DISTINCT id_usuario) FILTER (WHERE dia > current_date - 7) AS "personasSemana",
                       coalesce(sum(visitas), 0) AS visitas
                FROM agrocontrol.uso_pantalla WHERE dia > current_date - ?""", d);
        List<Map<String, Object>> porDia = jdbc.queryForList("""
                SELECT dia, count(DISTINCT id_usuario) AS personas, sum(visitas) AS visitas
                FROM agrocontrol.uso_pantalla WHERE dia > current_date - ? GROUP BY dia ORDER BY dia""", d);
        return Map.of("dias", d, "totales", totales, "secciones", secciones, "porDia", porDia);
    }

    @GetMapping("/comentarios")
    @Transactional(readOnly = true)
    public List<Map<String, Object>> comentarios(HttpServletRequest req) {
        autorizar(req);
        jdbc.execute("RESET ROLE");
        return jdbc.queryForList("""
                SELECT c.id_comentario AS id, c.tipo, c.texto, c.pantalla, c.creado_en AS "creadoEn", c.leido,
                       e.nombre AS empresa, u.nombre AS persona, u.email
                FROM agrocontrol.comentario c JOIN agrocontrol.empresa e USING (id_empresa)
                LEFT JOIN agrocontrol.usuario u ON u.id_usuario = c.id_usuario
                ORDER BY c.leido, c.creado_en DESC LIMIT 300""");
    }

    @PutMapping("/comentarios/{id}/leido")
    @Transactional
    public Map<String, Object> marcarLeido(@PathVariable Long id, HttpServletRequest req) {
        autorizar(req);
        jdbc.execute("RESET ROLE");
        if (jdbc.update("UPDATE agrocontrol.comentario SET leido = NOT leido WHERE id_comentario = ?", id) == 0) {
            throw new RecursoNoEncontradoException("No existe el comentario " + id);
        }
        return jdbc.queryForMap("SELECT id_comentario AS id, leido FROM agrocontrol.comentario WHERE id_comentario = ?", id);
    }
}

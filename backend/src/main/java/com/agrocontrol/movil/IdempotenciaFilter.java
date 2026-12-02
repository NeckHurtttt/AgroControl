package com.agrocontrol.movil;

import com.agrocontrol.empresa.infrastructure.EmpresaActual;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.ContentCachingResponseWrapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

/**
 * Envíos repetidos del celular sin señal: un POST/PUT con cabecera Idempotency-Key se procesa una sola vez.
 * Si la misma clave vuelve, se responde lo que se respondió la primera vez (con Idempotent-Replayed: true).
 * Corre después de la seguridad (sabe la empresa) y solo guarda respuestas exitosas: un error se puede reintentar.
 */
@Component
@Order(Ordered.LOWEST_PRECEDENCE - 10)
public class IdempotenciaFilter extends OncePerRequestFilter {

    private final org.springframework.beans.factory.ObjectProvider<JdbcTemplate> plantilla;
    private JdbcTemplate jdbc;

    // ObjectProvider: en las pruebas de controladores (@WebMvcTest) no hay base y el filtro no actúa
    public IdempotenciaFilter(org.springframework.beans.factory.ObjectProvider<JdbcTemplate> plantilla) {
        this.plantilla = plantilla;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String metodo = request.getMethod();
        return request.getHeader("Idempotency-Key") == null || !request.getRequestURI().startsWith("/api/")
                || !(metodo.equals("POST") || metodo.equals("PUT"));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String clave = request.getHeader("Idempotency-Key").trim();
        if (jdbc == null) jdbc = plantilla.getIfAvailable();
        if (jdbc == null || EmpresaActual.id() == null || clave.length() < 8 || clave.length() > 80) {
            chain.doFilter(request, response);
            return;
        }
        String ruta = request.getMethod() + " " + request.getRequestURI();
        List<Map<String, Object>> previo = jdbc.queryForList(
                "SELECT ruta, estado_http, respuesta FROM agrocontrol.envio_idempotente WHERE clave = ?", clave);
        if (!previo.isEmpty()) {
            Map<String, Object> p = previo.get(0);
            if (!ruta.equals(p.get("ruta"))) {
                escribir(response, 422, "{\"title\":\"Clave repetida\",\"status\":422,\"detail\":\"La clave de envío ya se usó para otra operación.\"}");
            } else if (p.get("estado_http") == null) {
                escribir(response, 409, "{\"title\":\"En proceso\",\"status\":409,\"detail\":\"Ese envío todavía se está procesando.\"}");
            } else {
                response.setHeader("Idempotent-Replayed", "true");
                escribir(response, (Integer) p.get("estado_http"), (String) p.get("respuesta"));
            }
            return;
        }
        // Reserva la clave antes de procesar: dos reintentos simultáneos no pasan los dos
        if (jdbc.update("""
                INSERT INTO agrocontrol.envio_idempotente (clave, metodo, ruta) VALUES (?, ?, ?)
                ON CONFLICT (clave) DO NOTHING""", clave, request.getMethod(), ruta) == 0) {
            escribir(response, 409, "{\"title\":\"En proceso\",\"status\":409,\"detail\":\"Ese envío todavía se está procesando.\"}");
            return;
        }
        ContentCachingResponseWrapper copia = new ContentCachingResponseWrapper(response);
        try {
            chain.doFilter(request, copia);
        } finally {
            int estado = copia.getStatus();
            if (estado >= 200 && estado < 300) {
                jdbc.update("UPDATE agrocontrol.envio_idempotente SET estado_http = ?, respuesta = ? WHERE clave = ?",
                        estado, new String(copia.getContentAsByteArray(), StandardCharsets.UTF_8), clave);
            } else {
                jdbc.update("DELETE FROM agrocontrol.envio_idempotente WHERE clave = ?", clave);
            }
            copia.copyBodyToResponse();
        }
    }

    private static void escribir(HttpServletResponse response, int estado, String cuerpo) throws IOException {
        response.setStatus(estado);
        if (cuerpo != null && !cuerpo.isEmpty()) {
            response.setContentType("application/json");
            response.setCharacterEncoding("UTF-8");
            response.getWriter().write(cuerpo);
        }
    }
}

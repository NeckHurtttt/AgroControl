package com.agrocontrol.empresa.infrastructure;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpMethod;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Prueba vencida o empresa dada de baja: puede seguir mirando y exportando sus datos, pero no cargar nada nuevo.
 * Responde 402 (pago requerido) a cualquier escritura. Cachea el estado 5 minutos por empresa.
 */
public class EmpresaVigenteFilter extends OncePerRequestFilter {

    private record Estado(boolean vigente, Instant leido) {
    }

    private final JdbcTemplate jdbc;
    private final Map<Long, Estado> cache = new ConcurrentHashMap<>();

    public EmpresaVigenteFilter(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Long empresa = EmpresaActual.id();
        boolean escritura = !HttpMethod.GET.matches(request.getMethod()) && !HttpMethod.HEAD.matches(request.getMethod())
                && !HttpMethod.OPTIONS.matches(request.getMethod());
        // Cambiar la contraseña siempre se permite
        if (empresa != null && escritura && !request.getRequestURI().startsWith("/api/auth/") && !vigente(empresa)) {
            response.setStatus(402);
            response.setContentType("application/problem+json");
            response.setCharacterEncoding("UTF-8");
            response.getWriter().write("{\"type\":\"about:blank\",\"title\":\"Payment Required\",\"status\":402,"
                    + "\"detail\":\"Terminó su período de prueba. Sus datos siguen disponibles para consultar y exportar; "
                    + "para seguir cargando, active su plan.\"}");
            return;
        }
        chain.doFilter(request, response);
    }

    private boolean vigente(Long empresa) {
        Estado e = cache.get(empresa);
        if (e == null || e.leido().isBefore(Instant.now().minusSeconds(300))) {
            List<Boolean> filas = jdbc.query("""
                    SELECT activa AND (prueba_hasta IS NULL OR prueba_hasta >= ?) FROM agrocontrol.empresa
                    WHERE id_empresa = ?""", (rs, i) -> rs.getBoolean(1), LocalDate.now(), empresa);
            e = new Estado(!filas.isEmpty() && filas.get(0), Instant.now());
            cache.put(empresa, e);
        }
        return e.vigente();
    }
}

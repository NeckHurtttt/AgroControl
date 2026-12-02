package com.agrocontrol.empresa.infrastructure;

import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;

/** Empresa del usuario de esta petición, sacada del token. */
public final class EmpresaActual {

    /** Para tokens sin empresa (emitidos antes de V17): no corresponde a ninguna, así que no ven nada. */
    public static final long NINGUNA = 0L;

    private EmpresaActual() {
    }

    /** null si la petición no tiene usuario (login, registro, salud, tareas internas). */
    public static Long id() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth instanceof JwtAuthenticationToken token) {
            return deToken(token.getToken());
        }
        return null;
    }

    public static Long deToken(Jwt jwt) {
        Object emp = jwt.getClaim("emp");
        if (emp instanceof Number n) return n.longValue();
        if (emp instanceof String s && s.matches("\\d+")) return Long.valueOf(s);
        return NINGUNA;
    }
}

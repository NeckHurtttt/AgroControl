package com.agrocontrol.asistente;

import com.agrocontrol.auth.infrastructure.security.UsuarioAutenticado;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

// Admin y jefe de campo (SecurityConfig): ve costos y deudas
@RestController
public class AsistenteController {

    public record Pregunta(@NotBlank(message = "Escriba su pregunta.") @Size(max = 500, message = "Máximo 500 caracteres.") String pregunta) {
    }

    private final AsistenteService service;

    public AsistenteController(AsistenteService service) {
        this.service = service;
    }

    @GetMapping("/api/asistente")
    public Map<String, Boolean> estado() {
        return Map.of("disponible", service.disponible());
    }

    @PostMapping("/api/asistente")
    public ResponseEntity<?> preguntar(@Valid @RequestBody Pregunta p, @AuthenticationPrincipal Jwt jwt) {
        try {
            // El contexto se arma con la empresa del usuario; la llamada a Claude va fuera de la transacción
            return ResponseEntity.ok(service.preguntar(p.pregunta().trim(), service.contexto(), UsuarioAutenticado.id(jwt)));
        } catch (IllegalStateException e) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("detail", e.getMessage(), "status", 503));
        }
    }
}

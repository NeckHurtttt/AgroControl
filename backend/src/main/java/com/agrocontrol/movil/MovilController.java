package com.agrocontrol.movil;

import com.agrocontrol.auth.infrastructure.security.UsuarioAutenticado;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
public class MovilController {

    public record Claves(@NotBlank @Size(max = 200) String p256dh, @NotBlank @Size(max = 100) String auth) {
    }

    public record Suscripcion(@NotBlank @Size(max = 600) String endpoint, @NotNull @Valid Claves keys) {
    }

    private final AvisosService avisos;

    public MovilController(AvisosService avisos) {
        this.avisos = avisos;
    }

    @GetMapping("/api/push/clave-publica")
    public Map<String, String> clavePublica() {
        return Map.of("clave", avisos.clavePublica());
    }

    @PostMapping("/api/push/suscripciones")
    public ResponseEntity<Void> suscribir(@Valid @RequestBody Suscripcion s, @AuthenticationPrincipal Jwt jwt) {
        avisos.suscribir(s.endpoint(), s.keys().p256dh(), s.keys().auth(), UsuarioAutenticado.id(jwt));
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/api/push/suscripciones")
    public ResponseEntity<Void> desuscribir(@RequestBody Map<String, String> cuerpo) {
        avisos.desuscribir(cuerpo.getOrDefault("endpoint", ""));
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/api/push/prueba")
    public Map<String, Integer> probar(@AuthenticationPrincipal Jwt jwt) {
        return Map.of("enviados", avisos.probar(UsuarioAutenticado.id(jwt)));
    }
}

package com.agrocontrol.auth.dosfactores;

import com.agrocontrol.auth.infrastructure.security.UsuarioAutenticado;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/auth/2fa")
public class DobleFactorController {

    private final DobleFactorService service;

    public DobleFactorController(DobleFactorService service) {
        this.service = service;
    }

    @GetMapping
    public Map<String, Boolean> estado(@AuthenticationPrincipal Jwt jwt) {
        return Map.of("activo", service.activo(UsuarioAutenticado.id(jwt)));
    }

    @PostMapping("/iniciar")
    public DobleFactorService.Alta iniciar(@AuthenticationPrincipal Jwt jwt) {
        return service.iniciar(UsuarioAutenticado.id(jwt));
    }

    @PostMapping("/activar")
    public ResponseEntity<Void> activar(@AuthenticationPrincipal Jwt jwt, @RequestBody Map<String, String> cuerpo) {
        service.activar(UsuarioAutenticado.id(jwt), cuerpo.get("codigo"));
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/desactivar")
    public ResponseEntity<Void> desactivar(@AuthenticationPrincipal Jwt jwt, @RequestBody Map<String, String> cuerpo) {
        service.desactivar(UsuarioAutenticado.id(jwt), cuerpo.get("codigo"));
        return ResponseEntity.noContent().build();
    }
}

package com.agrocontrol.auth.infrastructure.adapter.in.web;

import com.agrocontrol.auth.application.AuthService;
import com.agrocontrol.auth.application.command.CambiarPasswordCommand;
import com.agrocontrol.auth.infrastructure.adapter.in.web.dto.CambiarPasswordRequest;
import com.agrocontrol.auth.infrastructure.adapter.in.web.dto.LoginRequest;
import com.agrocontrol.auth.infrastructure.adapter.in.web.dto.SesionResponse;
import com.agrocontrol.auth.domain.exception.CredencialesInvalidasException;
import com.agrocontrol.auth.infrastructure.security.LimiteIntentosLogin;
import com.agrocontrol.auth.infrastructure.security.UsuarioAutenticado;
import com.agrocontrol.shared.domain.DemasiadosIntentosException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService service;
    private final LimiteIntentosLogin limite;

    @org.springframework.beans.factory.annotation.Value("${agrocontrol.visita.email:}")
    private String emailVisita;

    public AuthController(AuthService service, LimiteIntentosLogin limite, com.agrocontrol.auth.dosfactores.DobleFactorService dobleFactor) {
        this.service = service;
        this.limite = limite;
        this.dobleFactor = dobleFactor;
    }

    private final com.agrocontrol.auth.dosfactores.DobleFactorService dobleFactor;

    @PostMapping("/login")
    public SesionResponse login(@Valid @RequestBody LoginRequest request, HttpServletRequest http) {
        String ip = http.getRemoteAddr();
        long minutos = limite.minutosBloqueado(request.email(), ip);
        if (minutos > 0) {
            throw new DemasiadosIntentosException(
                    "Demasiados intentos fallidos. Espere " + minutos + " minuto(s) e intente de nuevo.");
        }
        try {
            SesionResponse sesion = SesionResponse.desde(service.iniciarSesion(request.email(), request.password()));
            try {
                dobleFactor.verificarEnLogin(request.email(), request.codigo());
            } catch (com.agrocontrol.auth.dosfactores.DobleFactorService.CodigoInvalidoException ex) {
                limite.registrarFallo(request.email(), ip);
                throw ex;
            }
            limite.registrarExito(request.email(), ip);
            return sesion;
        } catch (CredencialesInvalidasException ex) {
            limite.registrarFallo(request.email(), ip);
            throw ex;
        }
    }

    /** "Ver una estancia de ejemplo" de la página de venta. Sin agrocontrol.visita.email configurado no existe (404). */
    @PostMapping("/visita")
    public SesionResponse visita() {
        if (emailVisita == null || emailVisita.isBlank()) {
            throw new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND);
        }
        return service.sesionDeVisita(emailVisita).map(SesionResponse::desde)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(org.springframework.http.HttpStatus.NOT_FOUND));
    }

    // Datos frescos del usuario del token (el front lo llama al recargar la página)
    @GetMapping("/me")
    public SesionResponse yo(@AuthenticationPrincipal Jwt jwt) {
        return SesionResponse.desde(service.sesionActual(UsuarioAutenticado.id(jwt), jwt.getTokenValue()));
    }

    @PostMapping("/cambiar-password")
    public SesionResponse cambiarPassword(@AuthenticationPrincipal Jwt jwt,
                                          @Valid @RequestBody CambiarPasswordRequest request) {
        return SesionResponse.desde(service.cambiarPassword(UsuarioAutenticado.id(jwt),
                new CambiarPasswordCommand(request.passwordActual(), request.passwordNueva())));
    }
}

package com.agrocontrol.origen;

import com.agrocontrol.auth.infrastructure.security.UsuarioAutenticado;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;
import org.springframework.http.CacheControl;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;

// Emitir y administrar: administrador y jefe de campo (SecurityConfig). La vista /api/publico/origen es abierta.
@RestController
public class OrigenController {

    public record EmitirRequest(@DecimalMin(value = "0.001", message = "Las toneladas deben ser mayores que cero.") BigDecimal toneladas,
                                @Size(max = 120) String destino,
                                Boolean mostrarEmpresa,
                                Boolean mostrarUbicacion) {
    }

    public record CarenciaRequest(@Size(max = 120) String principioActivo,
                                  @Min(value = 0, message = "La carencia no puede ser negativa.")
                                  @Max(value = 365, message = "La carencia va hasta 365 días.") Integer carenciaDias) {
    }

    public record ActivoRequest(boolean activo) {
    }

    private final OrigenService service;

    public OrigenController(OrigenService service) {
        this.service = service;
    }

    @GetMapping("/api/campanas/{id}/origen")
    public List<OrigenService.Lote> lotes(@PathVariable Long id) {
        return service.lotesDeCampana(id);
    }

    @PostMapping("/api/campanas/{id}/origen")
    @ResponseStatus(HttpStatus.CREATED)
    public OrigenService.Lote emitir(@PathVariable Long id, @Valid @RequestBody EmitirRequest r, @AuthenticationPrincipal Jwt jwt) {
        return service.emitir(id, r.toneladas(), r.destino(), !Boolean.FALSE.equals(r.mostrarEmpresa()),
                !Boolean.FALSE.equals(r.mostrarUbicacion()), UsuarioAutenticado.id(jwt));
    }

    @GetMapping("/api/campanas/{id}/origen/productos")
    public List<OrigenService.ProductoCampana> productos(@PathVariable Long id) {
        return service.productosDeCampana(id);
    }

    @PutMapping("/api/origen/insumos/{id}/carencia")
    public OrigenService.ProductoCampana carencia(@PathVariable Long id, @Valid @RequestBody CarenciaRequest r) {
        return service.fijarCarencia(id, r.principioActivo(), r.carenciaDias());
    }

    @PostMapping("/api/origen/lotes/{id}/activo")
    public OrigenService.Lote activo(@PathVariable Long id, @RequestBody ActivoRequest r) {
        return service.cambiarActivo(id, r.activo());
    }

    /** Lo que ve quien escanea el QR. Sin sesión. */
    @GetMapping("/api/publico/origen/{token}")
    public ResponseEntity<OrigenService.Publico> publico(@PathVariable String token) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(service.publico(token));
    }
}

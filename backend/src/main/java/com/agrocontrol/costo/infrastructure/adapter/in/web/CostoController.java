package com.agrocontrol.costo.infrastructure.adapter.in.web;

import com.agrocontrol.auth.infrastructure.security.UsuarioAutenticado;
import com.agrocontrol.costo.application.CostoCampana;
import com.agrocontrol.costo.application.CostoCampanaService;
import com.agrocontrol.costo.domain.CategoriaGasto;
import com.agrocontrol.costo.domain.GastoCampana;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;

// Solo administrador y jefe de campo (SecurityConfig): los números de plata no los ve el operario.
@RestController
@RequestMapping("/api/campanas/{id}/costos")
public class CostoController {

    public record GastoRequest(
            @NotNull(message = "La categoría es obligatoria.") CategoriaGasto categoria,
            @NotBlank(message = "El concepto es obligatorio.")
            @Size(max = 120, message = "El concepto admite como máximo 120 caracteres.") String concepto,
            @NotNull(message = "El monto es obligatorio.")
            @DecimalMin(value = "0.01", message = "El monto debe ser mayor que cero.")
            @Digits(integer = 12, fraction = 2, message = "El monto admite 12 enteros y 2 decimales.") BigDecimal montoBs,
            @PastOrPresent(message = "La fecha no puede ser futura.") LocalDate fecha) {
    }

    public record PrecioRequest(
            @DecimalMin(value = "0.01", message = "El precio debe ser mayor que cero.")
            @Digits(integer = 10, fraction = 2, message = "El precio admite 10 enteros y 2 decimales.")
            BigDecimal precioVentaBsT) {
    }

    private final CostoCampanaService service;

    public CostoController(CostoCampanaService service) {
        this.service = service;
    }

    @GetMapping
    public CostoCampana calcular(@PathVariable Long id) {
        return service.calcular(id);
    }

    @PostMapping("/gastos")
    public ResponseEntity<GastoCampana> registrarGasto(@PathVariable Long id, @Valid @RequestBody GastoRequest request,
                                                       @AuthenticationPrincipal Jwt jwt) {
        return ResponseEntity.status(HttpStatus.CREATED).body(service.registrarGasto(id, request.categoria(),
                request.concepto(), request.montoBs(), request.fecha(), UsuarioAutenticado.id(jwt)));
    }

    @DeleteMapping("/gastos/{gastoId}")
    public ResponseEntity<Void> eliminarGasto(@PathVariable Long id, @PathVariable Long gastoId) {
        service.eliminarGasto(gastoId, id);
        return ResponseEntity.noContent().build();
    }

    // { "INSUMOS": 20000, "ARRIENDO": null, ... } — null quita ese rubro
    @PutMapping("/presupuesto")
    public ResponseEntity<Void> fijarPresupuesto(@PathVariable Long id, @RequestBody java.util.Map<String, BigDecimal> montos) {
        service.fijarPresupuesto(id, montos);
        return ResponseEntity.noContent().build();
    }

    // null borra el precio
    @PutMapping("/precio")
    public ResponseEntity<Void> fijarPrecio(@PathVariable Long id, @Valid @RequestBody PrecioRequest request) {
        service.fijarPrecioVenta(id, request.precioVentaBsT());
        return ResponseEntity.noContent().build();
    }
}

package com.agrocontrol.finanzas;

import com.agrocontrol.auth.infrastructure.security.UsuarioAutenticado;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.PastOrPresent;
import jakarta.validation.constraints.Size;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

// Solo administrador y jefe de campo (SecurityConfig), menos el tipo de cambio que lo lee cualquiera.
@RestController
@RequestMapping("/api/finanzas")
public class FinanzasController {

    public record TipoCambioRequest(@NotNull @DecimalMin(value = "0.01", message = "El tipo de cambio debe ser mayor que cero.") BigDecimal bsPorUsd) {
    }

    public record CuentaRequest(@NotBlank(message = "El proveedor es obligatorio.") @Size(max = 120) String proveedor,
                                @NotBlank(message = "El concepto es obligatorio.") @Size(max = 150) String concepto,
                                @NotNull @DecimalMin(value = "0.01", message = "El monto debe ser mayor que cero.") BigDecimal montoBs,
                                @NotNull(message = "Indique cuándo vence.") LocalDate vence) {
    }

    public record PagoRequest(@NotNull @DecimalMin(value = "0.01", message = "El pago debe ser mayor que cero.") BigDecimal montoBs) {
    }

    public record VentaRequest(@NotNull(message = "Elija la campaña.") Long campanaId,
                               @NotBlank(message = "El comprador es obligatorio.") @Size(max = 120) String comprador,
                               @PastOrPresent(message = "La fecha no puede ser futura.") LocalDate fecha,
                               @NotNull @DecimalMin(value = "0.001", message = "Las toneladas deben ser mayores que cero.") BigDecimal toneladas,
                               @NotNull @DecimalMin(value = "0.01", message = "El precio debe ser mayor que cero.") BigDecimal precioBsT,
                               @DecimalMin(value = "0", message = "Los descuentos no pueden ser negativos.") BigDecimal descuentosBs,
                               @Size(max = 40) String documento) {
    }

    private final FinanzasService service;

    public FinanzasController(FinanzasService service) {
        this.service = service;
    }

    @GetMapping("/tipo-cambio")
    public FinanzasService.TipoCambio tipoCambio() {
        return service.tipoCambio();
    }

    @PutMapping("/tipo-cambio")
    public FinanzasService.TipoCambio fijarTipoCambio(@Valid @RequestBody TipoCambioRequest r) {
        return service.fijarTipoCambio(r.bsPorUsd());
    }

    @GetMapping("/cuentas")
    public List<FinanzasService.Cuenta> cuentas(@RequestParam(defaultValue = "false") boolean pendientes) {
        return service.cuentas(pendientes);
    }

    @GetMapping("/por-pagar")
    public FinanzasService.PorPagar porPagar() {
        return service.porPagar();
    }

    @PostMapping("/cuentas")
    @ResponseStatus(HttpStatus.CREATED)
    public FinanzasService.Cuenta crearCuenta(@Valid @RequestBody CuentaRequest r, @AuthenticationPrincipal Jwt jwt) {
        return service.crearCuenta(r.proveedor(), r.concepto(), r.montoBs(), r.vence(), null, UsuarioAutenticado.id(jwt));
    }

    @PostMapping("/cuentas/{id}/pagos")
    public FinanzasService.Cuenta pagarCuenta(@PathVariable Long id, @Valid @RequestBody PagoRequest r) {
        return service.pagarCuenta(id, r.montoBs());
    }

    @GetMapping("/ventas")
    public List<FinanzasService.Venta> ventas() {
        return service.ventas();
    }

    @PostMapping("/ventas")
    @ResponseStatus(HttpStatus.CREATED)
    public FinanzasService.Venta registrarVenta(@Valid @RequestBody VentaRequest r, @AuthenticationPrincipal Jwt jwt) {
        return service.registrarVenta(r.campanaId(), r.comprador(), r.fecha(), r.toneladas(), r.precioBsT(), r.descuentosBs(),
                r.documento(), UsuarioAutenticado.id(jwt));
    }

    @PostMapping("/ventas/{id}/cobrar")
    public FinanzasService.Venta cobrar(@PathVariable Long id) {
        return service.marcarCobrada(id);
    }

    @GetMapping("/comparativo")
    public List<FinanzasService.FilaComparativo> comparativo() {
        return service.comparativo();
    }

    @GetMapping("/libro")
    public List<FinanzasService.Asiento> libro(@RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
                                               @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta) {
        LocalDate h = hasta == null ? LocalDate.now() : hasta;
        return service.libro(desde == null ? h.withDayOfYear(1) : desde, h);
    }
}

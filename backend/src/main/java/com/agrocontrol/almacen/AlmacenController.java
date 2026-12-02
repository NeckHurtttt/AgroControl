package com.agrocontrol.almacen;

import com.agrocontrol.auth.infrastructure.security.UsuarioAutenticado;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
public class AlmacenController {

    public record AlmacenRequest(@NotBlank(message = "El nombre es obligatorio.") @Size(max = 80) String nombre,
                                 @NotNull @Pattern(regexp = "GALPON|TANQUE|CIUDAD|OTRO", message = "Tipo no válido.") String tipo) {
    }

    public record TraspasoRequest(@NotNull(message = "Elija el insumo.") Long insumoId,
                                  @NotNull(message = "Elija de dónde sale.") Long desdeId,
                                  @NotNull(message = "Elija a dónde va.") Long hastaId,
                                  @NotNull @DecimalMin(value = "0.01", message = "La cantidad debe ser mayor que cero.") BigDecimal cantidad) {
    }

    public record RecetaRequest(@NotBlank(message = "El nombre es obligatorio.") @Size(max = 100) String nombre,
                                @Size(max = 60) String tipoLabor, Long cultivoId, @Size(max = 300) String notas, Boolean activa,
                                @NotEmpty(message = "Agregue al menos un insumo.") Map<Long, BigDecimal> dosis) {
    }

    public record OrdenRequest(Long recetaId, @DecimalMin(value = "0.01", message = "Las hectáreas deben ser mayores que cero.") BigDecimal hectareas,
                               @Size(max = 1000) String instrucciones) {
    }

    public record FirmaRequest(@NotBlank(message = "Falta la firma.") @Size(max = 300000, message = "La firma es demasiado grande.") String firma,
                               @NotBlank(message = "Escriba quién firma.") @Size(max = 100) String nombre) {
    }

    private final AlmacenService almacenes;
    private final RecetaService recetas;

    public AlmacenController(AlmacenService almacenes, RecetaService recetas) {
        this.almacenes = almacenes;
        this.recetas = recetas;
    }

    @GetMapping("/api/almacenes")
    public List<AlmacenService.Almacen> listar() {
        return almacenes.listar();
    }

    @PostMapping("/api/almacenes")
    @ResponseStatus(HttpStatus.CREATED)
    public AlmacenService.Almacen crear(@Valid @RequestBody AlmacenRequest r) {
        return almacenes.crear(r.nombre(), r.tipo());
    }

    @GetMapping("/api/almacenes/stock")
    public List<AlmacenService.StockAlmacen> stock() {
        return almacenes.stock();
    }

    @PostMapping("/api/almacenes/traspasos")
    @ResponseStatus(HttpStatus.CREATED)
    public AlmacenService.Traspaso traspasar(@Valid @RequestBody TraspasoRequest r, @AuthenticationPrincipal Jwt jwt) {
        return almacenes.traspasar(r.insumoId(), r.desdeId(), r.hastaId(), r.cantidad(), UsuarioAutenticado.id(jwt));
    }

    @GetMapping("/api/almacenes/lotes-por-vencer")
    public List<AlmacenService.Lote> lotesPorVencer(@RequestParam(defaultValue = "60") int dias) {
        return almacenes.lotesPorVencer(Math.max(0, Math.min(dias, 365)));
    }

    @GetMapping("/api/recetas")
    public List<RecetaService.Receta> recetas() {
        return recetas.listar();
    }

    @PostMapping("/api/recetas")
    @ResponseStatus(HttpStatus.CREATED)
    public RecetaService.Receta crearReceta(@Valid @RequestBody RecetaRequest r) {
        return recetas.guardar(null, r.nombre(), r.tipoLabor(), r.cultivoId(), r.notas(), r.activa() == null || r.activa(), r.dosis());
    }

    @PutMapping("/api/recetas/{id}")
    public RecetaService.Receta editarReceta(@PathVariable Long id, @Valid @RequestBody RecetaRequest r) {
        return recetas.guardar(id, r.nombre(), r.tipoLabor(), r.cultivoId(), r.notas(), r.activa() == null || r.activa(), r.dosis());
    }

    @GetMapping("/api/labores/{id}/orden")
    public RecetaService.Orden orden(@PathVariable Long id) {
        return recetas.orden(id);
    }

    @PutMapping("/api/labores/{id}/orden")
    public RecetaService.Orden guardarOrden(@PathVariable Long id, @Valid @RequestBody OrdenRequest r) {
        return recetas.guardarOrden(id, r.recetaId(), r.hectareas(), r.instrucciones());
    }

    @PostMapping("/api/labores/{id}/orden/aplicar-receta")
    public RecetaService.Orden aplicarReceta(@PathVariable Long id, @AuthenticationPrincipal Jwt jwt) {
        return recetas.aplicarReceta(id, UsuarioAutenticado.id(jwt));
    }

    @PostMapping("/api/labores/{id}/orden/firma")
    public RecetaService.Orden firmar(@PathVariable Long id, @Valid @RequestBody FirmaRequest r, @AuthenticationPrincipal Jwt jwt) {
        return recetas.firmar(id, r.firma(), r.nombre(), UsuarioAutenticado.id(jwt));
    }

    @GetMapping("/api/labores/{id}/orden/firma")
    public Map<String, String> verFirma(@PathVariable Long id) {
        return Map.of("firma", recetas.firma(id));
    }
}

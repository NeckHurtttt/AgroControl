package com.agrocontrol.insumo.infrastructure.adapter.in.web.dto;

import com.agrocontrol.insumo.domain.DocumentoCompra;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

public record RegistrarCompraRequest(
        @NotNull(message = "La cantidad es obligatoria.")
        @DecimalMin(value = "0.01", message = "La cantidad debe ser mayor que cero.")
        @Digits(integer = 10, fraction = 2, message = "La cantidad admite 10 enteros y 2 decimales.")
        BigDecimal cantidad,

        @Size(max = 150, message = "El motivo admite como máximo 150 caracteres.")
        String motivo,

        @Size(max = 120, message = "El proveedor admite como máximo 120 caracteres.")
        String proveedor,

        @Size(max = 40, message = "La factura admite como máximo 40 caracteres.")
        String numeroFactura,

        @DecimalMin(value = "0", message = "El precio no puede ser negativo.")
        @Digits(integer = 10, fraction = 4, message = "El precio admite 10 enteros y 4 decimales.")
        BigDecimal precioUnitarioBs,

        Long almacenId,

        @Size(max = 40, message = "El lote admite como máximo 40 caracteres.")
        String lote,

        java.time.LocalDate vencimiento,

        // A crédito: fecha en que vence el pago al proveedor (crea una cuenta por pagar; requiere precio)
        java.time.LocalDate pagoVence
) {
    public DocumentoCompra documento() {
        return new DocumentoCompra(proveedor, numeroFactura, precioUnitarioBs);
    }
}

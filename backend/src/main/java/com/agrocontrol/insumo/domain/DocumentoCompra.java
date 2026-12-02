package com.agrocontrol.insumo.domain;

import java.math.BigDecimal;

// De quién se compró, con qué factura y a cuánto la unidad (Bs); todo opcional.
// El precio alimenta el costo promedio del insumo y, con él, el costo por hectárea de cada campaña.
public record DocumentoCompra(String proveedor, String numeroFactura, BigDecimal precioUnitarioBs) {

    public static final DocumentoCompra VACIO = new DocumentoCompra(null, null, null);

    public DocumentoCompra {
        proveedor = limpiar(proveedor);
        numeroFactura = limpiar(numeroFactura);
        if (precioUnitarioBs != null && precioUnitarioBs.signum() < 0) {
            throw new IllegalArgumentException("El precio no puede ser negativo");
        }
    }

    public DocumentoCompra(String proveedor, String numeroFactura) {
        this(proveedor, numeroFactura, null);
    }

    private static String limpiar(String texto) {
        return texto == null || texto.isBlank() ? null : texto.trim();
    }
}

package com.agrocontrol.costo.domain;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Un gasto de la campaña fuera del almacén: contratista, alquiler de maquinaria, flete, arriendo, jornales. */
public record GastoCampana(Long id, Long campanaId, CategoriaGasto categoria, String concepto, BigDecimal montoBs,
                           LocalDate fecha, Long usuarioId) {

    public GastoCampana {
        if (campanaId == null) throw new IllegalArgumentException("El gasto debe pertenecer a una campaña");
        if (categoria == null) throw new IllegalArgumentException("La categoría es obligatoria");
        if (concepto == null || concepto.isBlank()) throw new IllegalArgumentException("El concepto es obligatorio");
        if (montoBs == null || montoBs.signum() <= 0) throw new IllegalArgumentException("El monto debe ser mayor que cero");
        if (usuarioId == null) throw new IllegalArgumentException("El gasto debe indicar un usuario");
        concepto = concepto.trim();
        if (fecha == null) fecha = LocalDate.now();
    }

    // Para la auditoría (AuditoriaAspect busca getId)
    public Long getId() { return id; }
}

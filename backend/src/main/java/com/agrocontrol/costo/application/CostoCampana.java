package com.agrocontrol.costo.application;

import com.agrocontrol.costo.domain.CategoriaGasto;
import com.agrocontrol.costo.domain.GastoCampana;
import com.agrocontrol.insumo.domain.CategoriaInsumo;

import java.math.BigDecimal;
import java.util.List;

/**
 * Cuánto costó una campaña, por hectárea y por tonelada, y cuánto dejó. Modelo de lectura: se calcula.
 * Los valores que dependen de un dato faltante (área, precio, cosecha) vienen en null.
 */
public record CostoCampana(
        Long campanaId,
        String cultivo,
        BigDecimal areaHa,
        BigDecimal costoInsumosBs,
        BigDecimal otrosGastosBs,
        BigDecimal costoTotalBs,
        BigDecimal costoPorHaBs,
        BigDecimal toneladasNetas,
        BigDecimal rendimientoTPorHa,
        BigDecimal costoPorToneladaBs,
        BigDecimal precioVentaBsT,
        BigDecimal ingresoBs,
        BigDecimal margenBs,
        BigDecimal margenPorHaBs,
        BigDecimal rendimientoEquilibrioTPorHa,
        int insumosSinPrecio,
        List<InsumoCosteado> insumos,
        List<TotalCategoria> gastosPorCategoria,
        List<GastoCampana> gastos,
        BigDecimal maquinariaPropiaBs,
        BigDecimal jornalesBs,
        BigDecimal contratistasBs,
        List<LineaPresupuesto> presupuesto,
        /** true: el ingreso sale de las ventas cargadas; false: es una estimación (t netas × precio de venta). */
        boolean ingresoDeVentas
) {
    public static final List<String> RUBROS =
            List.of("INSUMOS", "MAQUINARIA", "MANO_DE_OBRA", "CONTRATISTA", "ARRIENDO", "FLETE", "OTROS");

    /** presupuestoBs null = sin presupuesto cargado para ese rubro. */
    public record LineaPresupuesto(String rubro, BigDecimal presupuestoBs, BigDecimal realBs) {
    }

    public record InsumoCosteado(Long insumoId, String nombre, CategoriaInsumo categoria, String unidadMedida,
                                 BigDecimal cantidad, BigDecimal costoUnitarioBs, BigDecimal costoBs) {
    }

    public record TotalCategoria(CategoriaGasto categoria, BigDecimal montoBs) {
    }
}

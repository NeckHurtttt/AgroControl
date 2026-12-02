package com.agrocontrol.costo.domain;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.Optional;

public interface CostoRepository {
    List<GastoCampana> listarGastos(Long campanaId);
    GastoCampana guardarGasto(GastoCampana gasto);
    boolean borrarGasto(Long campanaId, Long gastoId);
    Optional<BigDecimal> precioVenta(Long campanaId);
    void fijarPrecioVenta(Long campanaId, BigDecimal precioBsPorTonelada);
    /** Costo promedio ponderado (Bs por unidad) de las compras con precio, por insumo. */
    Map<Long, BigDecimal> costoPromedioPorInsumo();
    /** Lo que viene de otros módulos: MAQUINARIA (horas × costo/hora + diésel del tanque), MANO_DE_OBRA (jornales), CONTRATISTA. */
    Map<CategoriaGasto, BigDecimal> costosOperativos(Long campanaId);
    Map<String, BigDecimal> presupuesto(Long campanaId);
    /** Neto vendido (t × precio − descuentos) o vacío si la campaña no tiene ventas cargadas. */
    Optional<BigDecimal> ingresoPorVentas(Long campanaId);
    void fijarPresupuesto(Long campanaId, String rubro, BigDecimal montoBs);
}

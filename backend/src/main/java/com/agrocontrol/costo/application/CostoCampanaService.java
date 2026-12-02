package com.agrocontrol.costo.application;

import com.agrocontrol.auditoria.application.Auditable;
import com.agrocontrol.campana.application.AvanceCampana;
import com.agrocontrol.campana.application.AvanceCampanaService;
import com.agrocontrol.campana.domain.Campana;
import com.agrocontrol.campana.domain.CampanaRepository;
import com.agrocontrol.costo.domain.CategoriaGasto;
import com.agrocontrol.costo.domain.CostoRepository;
import com.agrocontrol.costo.domain.GastoCampana;
import com.agrocontrol.parcela.domain.ParcelaRepository;
import com.agrocontrol.shared.domain.RecursoNoEncontradoException;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

public class CostoCampanaService {

    private final CostoRepository costoRepository;
    private final CampanaRepository campanaRepository;
    private final ParcelaRepository parcelaRepository;
    private final AvanceCampanaService avanceService;

    public CostoCampanaService(CostoRepository costoRepository, CampanaRepository campanaRepository,
                               ParcelaRepository parcelaRepository, AvanceCampanaService avanceService) {
        this.costoRepository = costoRepository;
        this.campanaRepository = campanaRepository;
        this.parcelaRepository = parcelaRepository;
        this.avanceService = avanceService;
    }

    @Transactional(readOnly = true)
    public CostoCampana calcular(Long campanaId) {
        return calcular(campanaId, costoRepository.costoPromedioPorInsumo());
    }

    /** Para calcular muchas campañas seguidas: el costo promedio de los insumos se consulta una sola vez. */
    public Map<Long, BigDecimal> costoPromedioPorInsumo() {
        return costoRepository.costoPromedioPorInsumo();
    }

    public CostoCampana calcular(Long campanaId, Map<Long, BigDecimal> promedios) {
        Campana campana = obtenerCampana(campanaId);
        AvanceCampana avance = avanceService.calcular(campanaId, LocalDate.now());

        List<CostoCampana.InsumoCosteado> insumos = new ArrayList<>();
        BigDecimal costoInsumos = BigDecimal.ZERO;
        int sinPrecio = 0;
        for (AvanceCampana.InsumoConsumido consumo : avance.insumos()) {
            BigDecimal unitario = promedios.get(consumo.insumoId());
            BigDecimal costo = unitario == null ? null : redondear(consumo.cantidad().multiply(unitario));
            if (costo == null) sinPrecio++;
            else costoInsumos = costoInsumos.add(costo);
            insumos.add(new CostoCampana.InsumoCosteado(consumo.insumoId(), consumo.nombre(), consumo.categoria(),
                    consumo.unidadMedida(), consumo.cantidad(),
                    unitario == null ? null : unitario.setScale(2, RoundingMode.HALF_UP), costo));
        }

        List<GastoCampana> gastos = costoRepository.listarGastos(campanaId);
        Map<CategoriaGasto, BigDecimal> porCategoria = new EnumMap<>(CategoriaGasto.class);
        gastos.forEach(g -> porCategoria.merge(g.categoria(), g.montoBs(), BigDecimal::add));
        Map<CategoriaGasto, BigDecimal> operativos = costoRepository.costosOperativos(campanaId);
        operativos.forEach((cat, monto) -> {
            if (monto.signum() > 0) porCategoria.merge(cat, monto, BigDecimal::add);
        });
        BigDecimal otros = porCategoria.values().stream().reduce(BigDecimal.ZERO, BigDecimal::add);

        BigDecimal total = redondear(costoInsumos.add(otros));
        BigDecimal area = campana.getAreaSembradaHa() != null ? campana.getAreaSembradaHa()
                : parcelaRepository.buscarPorId(campana.getParcelaId()).map(p -> p.getAreaHa()).orElse(null);
        boolean hayArea = area != null && area.signum() > 0;
        BigDecimal netas = avance.cosechaToneladasNetas();
        boolean hayCosecha = netas != null && netas.signum() > 0;
        BigDecimal precio = costoRepository.precioVenta(campanaId).orElse(null);

        BigDecimal porHa = hayArea ? dividir(total, area) : null;
        Optional<BigDecimal> vendido = costoRepository.ingresoPorVentas(campanaId);
        BigDecimal ingreso = vendido.map(CostoCampanaService::redondear)
                .orElse(hayCosecha && precio != null ? redondear(netas.multiply(precio)) : null);
        BigDecimal margen = ingreso == null ? null : ingreso.subtract(total);

        return new CostoCampana(
                campanaId, avance.cultivo(), area,
                redondear(costoInsumos), redondear(otros), total, porHa,
                netas,
                hayArea && hayCosecha ? netas.divide(area, 2, RoundingMode.HALF_UP) : null,
                hayCosecha ? dividir(total, netas) : null,
                precio, ingreso, margen,
                margen != null && hayArea ? dividir(margen, area) : null,
                // Toneladas por hectárea que hacen falta para cubrir el costo con ese precio
                porHa != null && precio != null ? porHa.divide(precio, 2, RoundingMode.HALF_UP) : null,
                sinPrecio, insumos,
                porCategoria.entrySet().stream()
                        .map(e -> new CostoCampana.TotalCategoria(e.getKey(), redondear(e.getValue()))).toList(),
                gastos,
                redondear(operativos.get(CategoriaGasto.MAQUINARIA)),
                redondear(operativos.get(CategoriaGasto.MANO_DE_OBRA)),
                redondear(operativos.get(CategoriaGasto.CONTRATISTA)),
                presupuesto(campanaId, costoInsumos, porCategoria),
                vendido.isPresent());
    }

    private List<CostoCampana.LineaPresupuesto> presupuesto(Long campanaId, BigDecimal insumos,
                                                             Map<CategoriaGasto, BigDecimal> porCategoria) {
        Map<String, BigDecimal> plan = costoRepository.presupuesto(campanaId);
        Map<String, BigDecimal> real = new java.util.HashMap<>();
        real.put("INSUMOS", insumos);
        porCategoria.forEach((cat, monto) -> real.merge(switch (cat) {
            case MAQUINARIA, MANO_DE_OBRA, CONTRATISTA, ARRIENDO, FLETE -> cat.name();
            default -> "OTROS";
        }, monto, BigDecimal::add));
        return CostoCampana.RUBROS.stream()
                .map(r -> new CostoCampana.LineaPresupuesto(r, plan.get(r), redondear(real.getOrDefault(r, BigDecimal.ZERO))))
                .toList();
    }

    @Transactional
    @Auditable(entidad = "CAMPANA", accion = "FIJAR_PRESUPUESTO")
    public void fijarPresupuesto(Long campanaId, Map<String, BigDecimal> montos) {
        obtenerCampana(campanaId);
        montos.forEach((rubro, monto) -> {
            if (!CostoCampana.RUBROS.contains(rubro)) throw new IllegalArgumentException("Rubro desconocido: " + rubro);
            if (monto != null && monto.signum() < 0) throw new IllegalArgumentException("El presupuesto no puede ser negativo");
            costoRepository.fijarPresupuesto(campanaId, rubro, monto);
        });
    }

    @Transactional
    @Auditable(entidad = "GASTO_CAMPANA", accion = "REGISTRAR")
    public GastoCampana registrarGasto(Long campanaId, CategoriaGasto categoria, String concepto, BigDecimal montoBs,
                                       LocalDate fecha, Long usuarioId) {
        obtenerCampana(campanaId);
        return costoRepository.guardarGasto(
                new GastoCampana(null, campanaId, categoria, concepto, montoBs, fecha, usuarioId));
    }

    @Transactional
    @Auditable(entidad = "GASTO_CAMPANA", accion = "ELIMINAR")
    public void eliminarGasto(Long gastoId, Long campanaId) {
        if (!costoRepository.borrarGasto(campanaId, gastoId)) {
            throw new RecursoNoEncontradoException("No existe el gasto " + gastoId + " en la campaña " + campanaId);
        }
    }

    @Transactional
    @Auditable(entidad = "CAMPANA", accion = "FIJAR_PRECIO_VENTA")
    public void fijarPrecioVenta(Long campanaId, BigDecimal precioBsPorTonelada) {
        obtenerCampana(campanaId);
        if (precioBsPorTonelada != null && precioBsPorTonelada.signum() <= 0) {
            throw new IllegalArgumentException("El precio debe ser mayor que cero");
        }
        costoRepository.fijarPrecioVenta(campanaId, precioBsPorTonelada);
    }

    private Campana obtenerCampana(Long campanaId) {
        return campanaRepository.buscarPorId(campanaId)
                .orElseThrow(() -> new RecursoNoEncontradoException("No existe la campaña con id: " + campanaId));
    }

    private static BigDecimal redondear(BigDecimal valor) {
        return valor.setScale(2, RoundingMode.HALF_UP);
    }

    private static BigDecimal dividir(BigDecimal a, BigDecimal b) {
        return a.divide(b, 2, RoundingMode.HALF_UP);
    }
}

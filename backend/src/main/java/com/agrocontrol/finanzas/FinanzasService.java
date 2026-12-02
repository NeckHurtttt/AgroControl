package com.agrocontrol.finanzas;

import com.agrocontrol.auditoria.application.Auditable;
import com.agrocontrol.costo.application.CostoCampana;
import com.agrocontrol.costo.application.CostoCampanaService;
import com.agrocontrol.shared.domain.RecursoNoEncontradoException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/** Tipo de cambio, cuentas por pagar, ventas de grano, comparación de campañas y libro de gastos. */
@Service
public class FinanzasService {

    public record TipoCambio(LocalDate fecha, BigDecimal bsPorUsd) {
    }

    public record Cuenta(Long id, String proveedor, String concepto, BigDecimal montoBs, BigDecimal pagadoBs, BigDecimal saldoBs,
                         LocalDate vence, boolean vencida) {
        public Long getId() { return id; }
    }

    public record PorPagar(BigDecimal cuentasBs, BigDecimal vencidoBs, BigDecimal contratistasBs, BigDecimal jornalesBs,
                           BigDecimal totalBs) {
    }

    public record Venta(Long id, Long campanaId, String comprador, LocalDate fecha, BigDecimal toneladas, BigDecimal precioBsT,
                        BigDecimal descuentosBs, BigDecimal netoBs, String documento, boolean cobrado) {
        public Long getId() { return id; }
    }

    public record FilaComparativo(Long campanaId, String campana, String cultivo, LocalDate inicio, String estado,
                                  BigDecimal areaHa, BigDecimal costoTotalBs, BigDecimal costoPorHaBs, BigDecimal rendimientoTPorHa,
                                  BigDecimal costoPorToneladaBs, BigDecimal ingresoBs, BigDecimal margenBs, BigDecimal margenPorHaBs) {
    }

    public record Asiento(LocalDate fecha, String tipo, String concepto, String campana, BigDecimal montoBs) {
    }

    private final JdbcTemplate jdbc;
    private final CostoCampanaService costos;

    public FinanzasService(JdbcTemplate jdbc, CostoCampanaService costos) {
        this.jdbc = jdbc;
        this.costos = costos;
    }

    // ---------- Tipo de cambio ----------

    @Transactional(readOnly = true)
    public TipoCambio tipoCambio() {
        return jdbc.query("SELECT fecha, bs_por_usd FROM agrocontrol.tipo_cambio ORDER BY fecha DESC LIMIT 1",
                        (rs, i) -> new TipoCambio(rs.getObject(1, LocalDate.class), rs.getBigDecimal(2)))
                .stream().findFirst().orElse(new TipoCambio(LocalDate.now(), new BigDecimal("6.96")));
    }

    @Transactional
    @Auditable(entidad = "TIPO_CAMBIO", accion = "FIJAR")
    public TipoCambio fijarTipoCambio(BigDecimal bsPorUsd) {
        jdbc.update("""
                INSERT INTO agrocontrol.tipo_cambio (fecha, bs_por_usd) VALUES (current_date, ?)
                ON CONFLICT (id_empresa, fecha) DO UPDATE SET bs_por_usd = excluded.bs_por_usd""", bsPorUsd);
        return tipoCambio();
    }

    // ---------- Cuentas por pagar ----------

    private static final String CUENTA = """
            SELECT id_cuenta, proveedor, concepto, monto_bs, pagado_bs, vence FROM agrocontrol.cuenta_por_pagar""";

    private List<Cuenta> cuentas(String donde, Object... args) {
        return jdbc.query(CUENTA + " " + donde, (rs, i) -> {
            BigDecimal saldo = rs.getBigDecimal(4).subtract(rs.getBigDecimal(5));
            LocalDate vence = rs.getObject(6, LocalDate.class);
            return new Cuenta(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getBigDecimal(4), rs.getBigDecimal(5), saldo,
                    vence, saldo.signum() > 0 && vence.isBefore(LocalDate.now()));
        }, args);
    }

    @Transactional(readOnly = true)
    public List<Cuenta> cuentas(boolean soloPendientes) {
        return cuentas((soloPendientes ? "WHERE pagado_bs < monto_bs " : "") + "ORDER BY (pagado_bs < monto_bs) DESC, vence");
    }

    @Transactional
    @Auditable(entidad = "CUENTA_POR_PAGAR", accion = "CREAR")
    public Cuenta crearCuenta(String proveedor, String concepto, BigDecimal montoBs, LocalDate vence, Long movimientoId, Long usuarioId) {
        Long id = jdbc.queryForObject("""
                INSERT INTO agrocontrol.cuenta_por_pagar (proveedor, concepto, monto_bs, vence, id_movimiento, id_usuario)
                VALUES (?, ?, ?, ?, ?, ?) RETURNING id_cuenta""", Long.class,
                proveedor.trim(), concepto.trim(), montoBs, vence, movimientoId, usuarioId);
        return cuentas("WHERE id_cuenta = ?", id).get(0);
    }

    @Transactional
    @Auditable(entidad = "CUENTA_POR_PAGAR", accion = "PAGAR")
    public Cuenta pagarCuenta(Long id, BigDecimal montoBs) {
        if (jdbc.update("UPDATE agrocontrol.cuenta_por_pagar SET pagado_bs = pagado_bs + ? WHERE id_cuenta = ? AND pagado_bs + ? <= monto_bs",
                montoBs, id, montoBs) == 0) {
            throw new IllegalArgumentException("El pago supera el saldo o la cuenta no existe");
        }
        return cuentas("WHERE id_cuenta = ?", id).get(0);
    }

    @Transactional(readOnly = true)
    public PorPagar porPagar() {
        Map<String, Object> r = jdbc.queryForMap("""
                SELECT (SELECT coalesce(sum(monto_bs - pagado_bs), 0) FROM agrocontrol.cuenta_por_pagar) AS cuentas,
                       (SELECT coalesce(sum(monto_bs - pagado_bs), 0) FROM agrocontrol.cuenta_por_pagar WHERE vence < current_date) AS vencido,
                       (SELECT coalesce(sum(monto_bs - pagado_bs), 0) FROM agrocontrol.servicio_contratista) AS contratistas,
                       (SELECT coalesce(sum(monto_bs), 0) FROM agrocontrol.jornal WHERE NOT pagado) AS jornales""");
        BigDecimal c = (BigDecimal) r.get("cuentas"), s = (BigDecimal) r.get("contratistas"), j = (BigDecimal) r.get("jornales");
        return new PorPagar(c, (BigDecimal) r.get("vencido"), s, j, c.add(s).add(j));
    }

    // ---------- Ventas de grano ----------

    private List<Venta> ventas(String donde, Object... args) {
        return jdbc.query("""
                SELECT id_venta, id_campana, comprador, fecha, toneladas, precio_bs_t, descuentos_bs, documento, cobrado
                FROM agrocontrol.venta_grano\s""" + donde, (rs, i) -> new Venta(rs.getLong(1), rs.getLong(2), rs.getString(3),
                rs.getObject(4, LocalDate.class), rs.getBigDecimal(5), rs.getBigDecimal(6), rs.getBigDecimal(7),
                rs.getBigDecimal(5).multiply(rs.getBigDecimal(6)).subtract(rs.getBigDecimal(7)).setScale(2, java.math.RoundingMode.HALF_UP),
                rs.getString(8), rs.getBoolean(9)), args);
    }

    @Transactional(readOnly = true)
    public List<Venta> ventas() {
        return ventas("ORDER BY fecha DESC, id_venta DESC");
    }

    @Transactional
    @Auditable(entidad = "VENTA_GRANO", accion = "REGISTRAR")
    public Venta registrarVenta(Long campanaId, String comprador, LocalDate fecha, BigDecimal toneladas, BigDecimal precioBsT,
                                BigDecimal descuentosBs, String documento, Long usuarioId) {
        if (jdbc.queryForObject("SELECT count(*) FROM agrocontrol.campana WHERE id_campana = ?", Integer.class, campanaId) == 0) {
            throw new RecursoNoEncontradoException("No existe la campaña " + campanaId);
        }
        Long id = jdbc.queryForObject("""
                INSERT INTO agrocontrol.venta_grano (id_campana, comprador, fecha, toneladas, precio_bs_t, descuentos_bs, documento, id_usuario)
                VALUES (?, ?, coalesce(?, current_date), ?, ?, coalesce(?, 0), ?, ?) RETURNING id_venta""", Long.class,
                campanaId, comprador.trim(), fecha, toneladas, precioBsT, descuentosBs,
                documento == null || documento.isBlank() ? null : documento.trim(), usuarioId);
        return ventas("WHERE id_venta = ?", id).get(0);
    }

    @Transactional
    @Auditable(entidad = "VENTA_GRANO", accion = "COBRAR")
    public Venta marcarCobrada(Long id) {
        if (jdbc.update("UPDATE agrocontrol.venta_grano SET cobrado = true WHERE id_venta = ?", id) == 0) {
            throw new RecursoNoEncontradoException("No existe la venta " + id);
        }
        return ventas("WHERE id_venta = ?", id).get(0);
    }

    // ---------- Comparar campañas ----------

    @Transactional(readOnly = true)
    public List<FilaComparativo> comparativo() {
        List<Map<String, Object>> campanas = jdbc.queryForList("""
                SELECT c.id_campana, cu.nombre AS cultivo, c.fecha_inicio, c.estado,
                       pr.nombre || ' · ' || p.codigo AS lugar
                FROM agrocontrol.campana c JOIN agrocontrol.cultivo cu USING (id_cultivo)
                JOIN agrocontrol.parcela p ON p.id_parcela = c.id_parcela JOIN agrocontrol.predio pr ON pr.id_predio = p.id_predio
                WHERE c.estado <> 'CANCELADA' ORDER BY c.fecha_inicio DESC""");
        var promedios = costos.costoPromedioPorInsumo();
        return campanas.stream().map(m -> {
            Long id = ((Number) m.get("id_campana")).longValue();
            CostoCampana c = costos.calcular(id, promedios);
            return new FilaComparativo(id, m.get("lugar") + " · " + m.get("cultivo"), (String) m.get("cultivo"),
                    ((java.sql.Date) m.get("fecha_inicio")).toLocalDate(), (String) m.get("estado"), c.areaHa(), c.costoTotalBs(),
                    c.costoPorHaBs(), c.rendimientoTPorHa(), c.costoPorToneladaBs(), c.ingresoBs(), c.margenBs(), c.margenPorHaBs());
        }).toList();
    }

    // ---------- Libro de gastos (para el contador) ----------

    @Transactional(readOnly = true)
    public List<Asiento> libro(LocalDate desde, LocalDate hasta) {
        return jdbc.query("""
                WITH camp AS (
                    SELECT c.id_campana, pr.nombre || ' · ' || p.codigo || ' · ' || cu.nombre AS nombre
                    FROM agrocontrol.campana c JOIN agrocontrol.cultivo cu USING (id_cultivo)
                    JOIN agrocontrol.parcela p ON p.id_parcela = c.id_parcela JOIN agrocontrol.predio pr ON pr.id_predio = p.id_predio)
                SELECT fecha, tipo, concepto, campana, monto FROM (
                    SELECT m.fecha::date AS fecha, 'Compra' AS tipo,
                           i.nombre || ' · ' || m.cantidad || ' ' || i.unidad_medida || coalesce(' · ' || m.proveedor, '') ||
                           coalesce(' · F ' || m.numero_factura, '') AS concepto, NULL AS campana,
                           round(m.cantidad * m.precio_unitario_bs, 2) AS monto
                    FROM agrocontrol.movimiento_insumo m JOIN agrocontrol.insumo i USING (id_insumo)
                    WHERE m.tipo = 'ENTRADA' AND m.precio_unitario_bs IS NOT NULL AND NOT m.anulado
                    UNION ALL
                    SELECT g.fecha, initcap(replace(g.categoria, '_', ' ')), g.concepto, camp.nombre, g.monto_bs
                    FROM agrocontrol.gasto_campana g LEFT JOIN camp USING (id_campana)
                    UNION ALL
                    SELECT j.fecha, 'Jornal', t.nombre || coalesce(' · ' || j.tarea, '') || ' · ' || j.dias || ' día(s)', camp.nombre, j.monto_bs
                    FROM agrocontrol.jornal j JOIN agrocontrol.trabajador t USING (id_trabajador) LEFT JOIN camp USING (id_campana)
                    UNION ALL
                    SELECT s.fecha, 'Contratista', c.nombre || ' · ' || s.descripcion, camp.nombre, s.monto_bs
                    FROM agrocontrol.servicio_contratista s JOIN agrocontrol.contratista c USING (id_contratista) LEFT JOIN camp USING (id_campana)
                    UNION ALL
                    SELECT mt.fecha, 'Mantenimiento', q.nombre || ' · ' || mt.descripcion, NULL, mt.costo_bs
                    FROM agrocontrol.mantenimiento mt JOIN agrocontrol.maquina q USING (id_maquina) WHERE mt.costo_bs > 0
                ) x WHERE fecha BETWEEN ? AND ? ORDER BY fecha, tipo""",
                (rs, i) -> new Asiento(rs.getObject(1, LocalDate.class), rs.getString(2), rs.getString(3), rs.getString(4),
                        rs.getBigDecimal(5)), desde, hasta);
    }
}

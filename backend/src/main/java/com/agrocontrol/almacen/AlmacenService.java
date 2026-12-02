package com.agrocontrol.almacen;

import com.agrocontrol.auditoria.application.Auditable;
import com.agrocontrol.shared.domain.ConflictoException;
import com.agrocontrol.shared.domain.RecursoNoEncontradoException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

/**
 * Varios depósitos por empresa. El stock total del insumo no cambia con un traspaso: es una SALIDA de un
 * almacén y una ENTRADA en otro (origen TRASPASO), y por almacén el stock es la suma de sus movimientos.
 */
@Service
public class AlmacenService {

    public record Almacen(Long id, String nombre, String tipo, boolean principal, boolean activo) {
        public Long getId() { return id; }
    }

    public record StockAlmacen(Long insumoId, String insumo, String unidadMedida, String categoria, Long almacenId,
                               String almacen, BigDecimal cantidad) {
    }

    public record Lote(Long id, Long insumoId, String insumo, String unidadMedida, Long almacenId, String almacen,
                       String codigo, LocalDate vencimiento, BigDecimal cantidad, long diasParaVencer) {
        public Long getId() { return id; }
    }

    public record Traspaso(Long salidaId, Long entradaId) {
        public Long getId() { return entradaId; }
    }

    private final JdbcTemplate jdbc;
    private final com.agrocontrol.insumo.application.InventarioService inventario;

    public AlmacenService(JdbcTemplate jdbc, com.agrocontrol.insumo.application.InventarioService inventario) {
        this.jdbc = jdbc;
        this.inventario = inventario;
    }

    /** Compra que entra a un almacén elegido y, si trae vencimiento, deja su lote. Todo o nada. */
    @Transactional
    public com.agrocontrol.insumo.domain.MovimientoInsumo comprar(Long insumoId, BigDecimal cantidad, String motivo,
                                                                 com.agrocontrol.insumo.domain.DocumentoCompra documento,
                                                                 Long usuarioId, Long almacenId, String lote, LocalDate vencimiento) {
        return comprar(insumoId, cantidad, motivo, documento, usuarioId, almacenId, lote, vencimiento, null);
    }

    @Transactional
    public com.agrocontrol.insumo.domain.MovimientoInsumo comprar(Long insumoId, BigDecimal cantidad, String motivo,
                                                                 com.agrocontrol.insumo.domain.DocumentoCompra documento,
                                                                 Long usuarioId, Long almacenId, String lote, LocalDate vencimiento,
                                                                 LocalDate pagoVence) {
        var movimiento = inventario.registrarCompra(insumoId, cantidad, motivo, documento, usuarioId);
        ubicar(movimiento.getId(), almacenId);
        registrarLote(movimiento.getId(), lote, vencimiento);
        if (pagoVence != null) {
            if (documento.precioUnitarioBs() == null || documento.precioUnitarioBs().signum() == 0) {
                throw new IllegalArgumentException("Para comprar a crédito indique el precio");
            }
            String insumo = jdbc.queryForObject("SELECT nombre FROM agrocontrol.insumo WHERE id_insumo = ?", String.class, insumoId);
            jdbc.update("""
                    INSERT INTO agrocontrol.cuenta_por_pagar (proveedor, concepto, monto_bs, vence, id_movimiento, id_usuario)
                    VALUES (?, ?, ?, ?, ?, ?)""",
                    documento.proveedor() == null ? "Proveedor sin nombre" : documento.proveedor(),
                    insumo + " · " + cantidad.stripTrailingZeros().toPlainString()
                            + (documento.numeroFactura() == null ? "" : " · F " + documento.numeroFactura()),
                    cantidad.multiply(documento.precioUnitarioBs()).setScale(2, java.math.RoundingMode.HALF_UP),
                    pagoVence, movimiento.getId(), usuarioId);
        }
        return movimiento;
    }

    @Transactional(readOnly = true)
    public List<Almacen> listar() {
        return jdbc.query("SELECT * FROM agrocontrol.almacen ORDER BY principal DESC, activo DESC, nombre",
                (rs, i) -> new Almacen(rs.getLong("id_almacen"), rs.getString("nombre"), rs.getString("tipo"),
                        rs.getBoolean("principal"), rs.getBoolean("activo")));
    }

    @Transactional
    @Auditable(entidad = "ALMACEN", accion = "CREAR")
    public Almacen crear(String nombre, String tipo) {
        Long id = jdbc.queryForObject("INSERT INTO agrocontrol.almacen (nombre, tipo) VALUES (?, ?) RETURNING id_almacen",
                Long.class, nombre.trim(), tipo);
        return listar().stream().filter(a -> a.id().equals(id)).findFirst().orElseThrow();
    }

    @Transactional(readOnly = true)
    public List<StockAlmacen> stock() {
        return jdbc.query("""
                SELECT i.id_insumo, i.nombre, i.unidad_medida, i.categoria, a.id_almacen, a.nombre AS almacen,
                       sum(CASE m.tipo WHEN 'ENTRADA' THEN m.cantidad ELSE -m.cantidad END) AS cantidad
                FROM agrocontrol.movimiento_insumo m
                JOIN agrocontrol.insumo i USING (id_insumo)
                JOIN agrocontrol.almacen a ON a.id_almacen = m.id_almacen
                GROUP BY i.id_insumo, i.nombre, i.unidad_medida, i.categoria, a.id_almacen, a.nombre
                HAVING sum(CASE m.tipo WHEN 'ENTRADA' THEN m.cantidad ELSE -m.cantidad END) <> 0
                ORDER BY i.nombre, a.nombre""",
                (rs, i) -> new StockAlmacen(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4),
                        rs.getLong(5), rs.getString(6), rs.getBigDecimal(7)));
    }

    BigDecimal stockEn(Long insumoId, Long almacenId) {
        return jdbc.queryForObject("""
                SELECT coalesce(sum(CASE tipo WHEN 'ENTRADA' THEN cantidad ELSE -cantidad END), 0)
                FROM agrocontrol.movimiento_insumo WHERE id_insumo = ? AND id_almacen = ?""",
                BigDecimal.class, insumoId, almacenId);
    }

    @Transactional
    @Auditable(entidad = "TRASPASO", accion = "REGISTRAR")
    public Traspaso traspasar(Long insumoId, Long desdeId, Long hastaId, BigDecimal cantidad, Long usuarioId) {
        if (desdeId.equals(hastaId)) throw new IllegalArgumentException("Elija dos almacenes distintos");
        Map<Long, String> nombres = Map.of(desdeId, nombre(desdeId), hastaId, nombre(hastaId));
        // Bloquea el insumo: dos traspasos simultáneos no pueden sacar el mismo stock dos veces
        jdbc.queryForObject("SELECT id_insumo FROM agrocontrol.insumo WHERE id_insumo = ? FOR UPDATE", Long.class, insumoId);
        BigDecimal hay = stockEn(insumoId, desdeId);
        if (hay.compareTo(cantidad) < 0) {
            throw new ConflictoException("En " + nombres.get(desdeId) + " solo hay " + hay.stripTrailingZeros().toPlainString());
        }
        String sql = """
                INSERT INTO agrocontrol.movimiento_insumo (id_insumo, tipo, cantidad, motivo, id_usuario, origen, id_almacen)
                VALUES (?, ?, ?, ?, ?, 'TRASPASO', ?) RETURNING id_movimiento""";
        Long salida = jdbc.queryForObject(sql, Long.class, insumoId, "SALIDA", cantidad,
                "Traspaso a " + nombres.get(hastaId), usuarioId, desdeId);
        Long entrada = jdbc.queryForObject(sql, Long.class, insumoId, "ENTRADA", cantidad,
                "Traspaso desde " + nombres.get(desdeId), usuarioId, hastaId);
        return new Traspaso(salida, entrada);
    }

    /** Pone un movimiento recién creado (compra, carga de diésel) en otro almacén. Si es salida, valida que alcance. */
    @Transactional
    public void ubicar(Long movimientoId, Long almacenId) {
        if (almacenId == null) return;
        nombre(almacenId);
        Map<String, Object> m = jdbc.queryForMap(
                "SELECT id_insumo, tipo, cantidad FROM agrocontrol.movimiento_insumo WHERE id_movimiento = ?", movimientoId);
        jdbc.update("UPDATE agrocontrol.movimiento_insumo SET id_almacen = ? WHERE id_movimiento = ?", almacenId, movimientoId);
        if ("SALIDA".equals(m.get("tipo")) && stockEn(((Number) m.get("id_insumo")).longValue(), almacenId).signum() < 0) {
            throw new ConflictoException("No alcanza el stock en " + nombre(almacenId));
        }
    }

    @Transactional
    public void registrarLote(Long movimientoId, String codigo, LocalDate vencimiento) {
        if (vencimiento == null) return;
        jdbc.update("""
                INSERT INTO agrocontrol.lote_insumo (id_insumo, id_almacen, codigo, vencimiento, cantidad, id_movimiento)
                SELECT id_insumo, id_almacen, ?, ?, cantidad, id_movimiento FROM agrocontrol.movimiento_insumo
                WHERE id_movimiento = ?""", codigo == null || codigo.isBlank() ? null : codigo.trim(), vencimiento, movimientoId);
    }

    /** Lotes que vencen en los próximos días (o ya vencieron) y de los que todavía queda algo (ver V26). */
    @Transactional(readOnly = true)
    public List<Lote> lotesPorVencer(int dias) {
        return jdbc.query("""
                SELECT l.id_lote, l.id_insumo, i.nombre, i.unidad_medida, l.id_almacen, a.nombre AS almacen, l.codigo,
                       l.vencimiento, l.queda, (l.vencimiento - current_date) AS dias
                FROM agrocontrol.lote_vigente l JOIN agrocontrol.insumo i USING (id_insumo)
                LEFT JOIN agrocontrol.almacen a ON a.id_almacen = l.id_almacen
                WHERE l.vencimiento <= current_date + ? AND l.queda > 0
                ORDER BY l.vencimiento""",
                (rs, i) -> new Lote(rs.getLong(1), rs.getLong(2), rs.getString(3), rs.getString(4),
                        rs.getObject(5) == null ? null : rs.getLong(5), rs.getString(6), rs.getString(7),
                        rs.getObject(8, LocalDate.class), rs.getBigDecimal(9), rs.getLong(10)), dias);
    }

    private String nombre(Long almacenId) {
        return jdbc.query("SELECT nombre FROM agrocontrol.almacen WHERE id_almacen = ? AND activo", (rs, i) -> rs.getString(1), almacenId)
                .stream().findFirst().orElseThrow(() -> new RecursoNoEncontradoException("No existe el almacén " + almacenId));
    }
}

package com.agrocontrol.almacen;

import com.agrocontrol.auditoria.application.Auditable;
import com.agrocontrol.insumo.application.InventarioService;
import com.agrocontrol.shared.domain.ConflictoException;
import com.agrocontrol.shared.domain.RecursoNoEncontradoException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 * Recetas de aplicación (dosis por hectárea) y órdenes de trabajo: el jefe arma la orden con receta,
 * hectáreas e instrucciones; el operario la ve en el celular, la aplica (descuenta stock) y la firma.
 */
@Service
public class RecetaService {

    public record Item(Long insumoId, String insumo, String unidadMedida, BigDecimal dosisPorHa) {
    }

    public record Receta(Long id, String nombre, String tipoLabor, Long cultivoId, String notas, boolean activa, List<Item> items) {
        public Long getId() { return id; }
    }

    public record Linea(Long insumoId, String insumo, String unidadMedida, BigDecimal dosisPorHa, BigDecimal cantidad,
                        BigDecimal stock) {
    }

    public record Orden(Long laborId, String tipoLabor, String parcela, java.time.LocalDate fechaPlan, String estadoLabor,
                        Long recetaId, String receta, BigDecimal hectareas, String instrucciones, List<Linea> lineas,
                        boolean recetaAplicada, String firmadoPor, boolean firmada, LocalDateTime cerradaEn) {
        public Long getId() { return laborId; }
    }

    private final JdbcTemplate jdbc;
    private final InventarioService inventario;

    public RecetaService(JdbcTemplate jdbc, InventarioService inventario) {
        this.jdbc = jdbc;
        this.inventario = inventario;
    }

    @Transactional(readOnly = true)
    public List<Receta> listar() {
        List<Receta> base = jdbc.query("SELECT * FROM agrocontrol.receta ORDER BY activa DESC, nombre",
                (rs, i) -> new Receta(rs.getLong("id_receta"), rs.getString("nombre"), rs.getString("tipo_labor"),
                        rs.getObject("id_cultivo") == null ? null : rs.getLong("id_cultivo"), rs.getString("notas"),
                        rs.getBoolean("activa"), null));
        return base.stream().map(r -> new Receta(r.id(), r.nombre(), r.tipoLabor(), r.cultivoId(), r.notas(), r.activa(), items(r.id())))
                .toList();
    }

    private List<Item> items(Long recetaId) {
        return jdbc.query("""
                SELECT ri.id_insumo, i.nombre, i.unidad_medida, ri.dosis_por_ha FROM agrocontrol.receta_item ri
                JOIN agrocontrol.insumo i USING (id_insumo) WHERE ri.id_receta = ? ORDER BY i.nombre""",
                (rs, i) -> new Item(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getBigDecimal(4)), recetaId);
    }

    /** Crea (id null) o reemplaza una receta con sus dosis. */
    @Transactional
    @Auditable(entidad = "RECETA", accion = "GUARDAR")
    public Receta guardar(Long id, String nombre, String tipoLabor, Long cultivoId, String notas, boolean activa,
                          Map<Long, BigDecimal> dosis) {
        if (dosis == null || dosis.isEmpty()) throw new IllegalArgumentException("La receta necesita al menos un insumo");
        Long recetaId = id;
        if (id == null) {
            recetaId = jdbc.queryForObject("""
                    INSERT INTO agrocontrol.receta (nombre, tipo_labor, id_cultivo, notas, activa) VALUES (?, ?, ?, ?, ?)
                    RETURNING id_receta""", Long.class, nombre.trim(), vacio(tipoLabor), cultivoId, vacio(notas), activa);
        } else {
            if (jdbc.update("UPDATE agrocontrol.receta SET nombre = ?, tipo_labor = ?, id_cultivo = ?, notas = ?, activa = ? WHERE id_receta = ?",
                    nombre.trim(), vacio(tipoLabor), cultivoId, vacio(notas), activa, id) == 0) {
                throw new RecursoNoEncontradoException("No existe la receta " + id);
            }
            jdbc.update("DELETE FROM agrocontrol.receta_item WHERE id_receta = ?", id);
        }
        for (Map.Entry<Long, BigDecimal> e : dosis.entrySet()) {
            if (e.getValue() == null || e.getValue().signum() <= 0) throw new IllegalArgumentException("Cada dosis debe ser mayor que cero");
            jdbc.update("INSERT INTO agrocontrol.receta_item (id_receta, id_insumo, dosis_por_ha) VALUES (?, ?, ?)",
                    recetaId, e.getKey(), e.getValue());
        }
        Long finalId = recetaId;
        return listar().stream().filter(r -> r.id().equals(finalId)).findFirst().orElseThrow();
    }

    // ---------- Órdenes de trabajo ----------

    @Transactional(readOnly = true)
    public Orden orden(Long laborId) {
        Map<String, Object> l = jdbc.query("""
                SELECT l.id_labor, l.tipo, l.fecha_plan, l.estado, p.codigo || ' · ' || pr.nombre AS parcela,
                       coalesce(c.area_sembrada_ha, p.area_ha) AS area,
                       o.id_receta, r.nombre AS receta, o.hectareas, o.instrucciones, o.receta_aplicada, o.firmado_por,
                       o.firma IS NOT NULL AS firmada, o.cerrada_en
                FROM agrocontrol.labor l
                JOIN agrocontrol.parcela p ON p.id_parcela = l.id_parcela
                JOIN agrocontrol.predio pr ON pr.id_predio = p.id_predio
                JOIN agrocontrol.campana c ON c.id_campana = l.id_campana
                LEFT JOIN agrocontrol.orden_trabajo o ON o.id_labor = l.id_labor
                LEFT JOIN agrocontrol.receta r ON r.id_receta = o.id_receta
                WHERE l.id_labor = ?""", (rs, i) -> {
                    Map<String, Object> m = new java.util.HashMap<>();
                    for (int c = 1; c <= rs.getMetaData().getColumnCount(); c++) m.put(rs.getMetaData().getColumnLabel(c), rs.getObject(c));
                    return m;
                }, laborId).stream().findFirst()
                .orElseThrow(() -> new RecursoNoEncontradoException("No existe la labor " + laborId));
        BigDecimal ha = l.get("hectareas") != null ? (BigDecimal) l.get("hectareas") : (BigDecimal) l.get("area");
        Long recetaId = l.get("id_receta") == null ? null : ((Number) l.get("id_receta")).longValue();
        List<Linea> lineas = recetaId == null ? List.of() : jdbc.query("""
                SELECT ri.id_insumo, i.nombre, i.unidad_medida, ri.dosis_por_ha, i.stock_actual
                FROM agrocontrol.receta_item ri JOIN agrocontrol.insumo i USING (id_insumo) WHERE ri.id_receta = ? ORDER BY i.nombre""",
                (rs, i) -> new Linea(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getBigDecimal(4),
                        ha == null ? null : rs.getBigDecimal(4).multiply(ha).setScale(2, RoundingMode.HALF_UP), rs.getBigDecimal(5)),
                recetaId);
        java.sql.Timestamp cerrada = (java.sql.Timestamp) l.get("cerrada_en");
        return new Orden(laborId, (String) l.get("tipo"), (String) l.get("parcela"),
                ((java.sql.Date) l.get("fecha_plan")).toLocalDate(), (String) l.get("estado"), recetaId, (String) l.get("receta"),
                ha, (String) l.get("instrucciones"), lineas, Boolean.TRUE.equals(l.get("receta_aplicada")),
                (String) l.get("firmado_por"), Boolean.TRUE.equals(l.get("firmada")), cerrada == null ? null : cerrada.toLocalDateTime());
    }

    @Transactional
    @Auditable(entidad = "ORDEN_TRABAJO", accion = "GUARDAR")
    public Orden guardarOrden(Long laborId, Long recetaId, BigDecimal hectareas, String instrucciones) {
        Orden actual = orden(laborId);
        if (actual.cerradaEn() != null) throw new ConflictoException("La orden ya fue firmada y cerrada");
        if (actual.recetaAplicada() && recetaId != null && !recetaId.equals(actual.recetaId())) {
            throw new ConflictoException("La receta ya se aplicó; no se puede cambiar");
        }
        jdbc.update("""
                INSERT INTO agrocontrol.orden_trabajo (id_labor, id_receta, hectareas, instrucciones) VALUES (?, ?, ?, ?)
                ON CONFLICT (id_labor) DO UPDATE SET id_receta = excluded.id_receta, hectareas = excluded.hectareas,
                                                    instrucciones = excluded.instrucciones""",
                laborId, recetaId, hectareas, vacio(instrucciones));
        return orden(laborId);
    }

    /** Descuenta del almacén cada insumo de la receta × hectáreas, como consumos de la labor. Una sola vez. */
    @Transactional
    @Auditable(entidad = "ORDEN_TRABAJO", accion = "APLICAR_RECETA")
    public Orden aplicarReceta(Long laborId, Long usuarioId) {
        Orden o = orden(laborId);
        if (o.recetaId() == null) throw new IllegalArgumentException("La orden no tiene receta");
        if (o.hectareas() == null) throw new IllegalArgumentException("Indique las hectáreas de la orden");
        if (o.recetaAplicada()) throw new ConflictoException("La receta ya se aplicó en esta labor");
        for (Linea linea : o.lineas()) {
            // Clave fija por labor+insumo: si el celular reintenta, no descuenta dos veces
            inventario.registrarConsumo(laborId, linea.insumoId(), linea.cantidad(), usuarioId,
                    "receta-" + laborId + "-" + linea.insumoId());
        }
        jdbc.update("UPDATE agrocontrol.orden_trabajo SET receta_aplicada = true WHERE id_labor = ?", laborId);
        return orden(laborId);
    }

    @Transactional
    @Auditable(entidad = "ORDEN_TRABAJO", accion = "FIRMAR")
    public Orden firmar(Long laborId, String firmaPng, String nombre, Long usuarioId) {
        if (firmaPng == null || !firmaPng.startsWith("data:image/png;base64,")) {
            throw new IllegalArgumentException("La firma debe ser una imagen PNG");
        }
        orden(laborId);
        int filas = jdbc.update("""
                INSERT INTO agrocontrol.orden_trabajo (id_labor, firma, firmado_por, cerrada_en, id_usuario_cierre)
                VALUES (?, ?, ?, now(), ?)
                ON CONFLICT (id_labor) DO UPDATE SET firma = excluded.firma, firmado_por = excluded.firmado_por,
                    cerrada_en = excluded.cerrada_en, id_usuario_cierre = excluded.id_usuario_cierre
                WHERE agrocontrol.orden_trabajo.cerrada_en IS NULL""", laborId, firmaPng, nombre.trim(), usuarioId);
        if (filas == 0) throw new ConflictoException("La orden ya estaba firmada");
        return orden(laborId);
    }

    @Transactional(readOnly = true)
    public String firma(Long laborId) {
        return jdbc.query("SELECT firma FROM agrocontrol.orden_trabajo WHERE id_labor = ?", (rs, i) -> rs.getString(1), laborId)
                .stream().filter(java.util.Objects::nonNull).findFirst()
                .orElseThrow(() -> new RecursoNoEncontradoException("La orden no está firmada"));
    }

    private static String vacio(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}

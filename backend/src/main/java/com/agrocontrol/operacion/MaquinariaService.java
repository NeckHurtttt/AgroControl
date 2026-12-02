package com.agrocontrol.operacion;

import com.agrocontrol.auditoria.application.Auditable;
import com.agrocontrol.insumo.application.InventarioService;
import com.agrocontrol.insumo.domain.CategoriaInsumo;
import com.agrocontrol.insumo.domain.Insumo;
import com.agrocontrol.insumo.domain.MovimientoInsumo;
import com.agrocontrol.insumo.domain.TipoMovimiento;
import com.agrocontrol.shared.domain.RecursoNoEncontradoException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@Service
public class MaquinariaService {

    public record Uso(Long id, Long maquinaId, Long campanaId, LocalDate fecha, BigDecimal horas, BigDecimal hectareas,
                      BigDecimal dieselL, Long movimientoId, String tarea, String operador) {
        public Long getId() { return id; }
    }

    public record Mantenimiento(Long id, Long maquinaId, LocalDate fecha, BigDecimal horometro, String tipo,
                                String descripcion, BigDecimal costoBs) {
        public Long getId() { return id; }
    }

    private static final RowMapper<Maquina> MAQUINA = (rs, i) -> new Maquina(rs.getLong("id_maquina"),
            rs.getString("nombre"), rs.getString("tipo"), rs.getString("marca"), rs.getString("modelo"),
            (Integer) rs.getObject("anio"), rs.getBigDecimal("horometro"), rs.getBigDecimal("costo_hora_bs"),
            rs.getBigDecimal("intervalo_mant_horas"), rs.getBigDecimal("ultimo_mant_horas"), rs.getBoolean("activa"));

    private static final RowMapper<Uso> USO = (rs, i) -> new Uso(rs.getLong("id_uso"), rs.getLong("id_maquina"),
            largo(rs, "id_campana"), rs.getObject("fecha", LocalDate.class), rs.getBigDecimal("horas"),
            rs.getBigDecimal("hectareas"), rs.getBigDecimal("diesel_l"), largo(rs, "id_movimiento"),
            rs.getString("tarea"), rs.getString("operador"));

    private static final RowMapper<Mantenimiento> MANT = (rs, i) -> new Mantenimiento(rs.getLong("id_mantenimiento"),
            rs.getLong("id_maquina"), rs.getObject("fecha", LocalDate.class), rs.getBigDecimal("horometro"),
            rs.getString("tipo"), rs.getString("descripcion"), rs.getBigDecimal("costo_bs"));

    private final JdbcTemplate jdbc;
    private final InventarioService inventario;
    private final com.agrocontrol.almacen.AlmacenService almacenes;

    public MaquinariaService(JdbcTemplate jdbc, InventarioService inventario, com.agrocontrol.almacen.AlmacenService almacenes) {
        this.jdbc = jdbc;
        this.inventario = inventario;
        this.almacenes = almacenes;
    }

    @Transactional(readOnly = true)
    public List<Maquina> listar() {
        return jdbc.query("SELECT * FROM agrocontrol.maquina ORDER BY activa DESC, nombre", MAQUINA);
    }

    @Transactional(readOnly = true)
    public Maquina obtener(Long id) {
        return jdbc.query("SELECT * FROM agrocontrol.maquina WHERE id_maquina = ?", MAQUINA, id).stream().findFirst()
                .orElseThrow(() -> new RecursoNoEncontradoException("No existe la máquina " + id));
    }

    @Transactional
    @Auditable(entidad = "MAQUINA", accion = "CREAR")
    public Maquina crear(String nombre, String tipo, String marca, String modelo, Integer anio, BigDecimal horometro,
                         BigDecimal costoHoraBs, BigDecimal intervalo) {
        BigDecimal h = horometro == null ? BigDecimal.ZERO : horometro;
        Long id = jdbc.queryForObject("""
                INSERT INTO agrocontrol.maquina (nombre, tipo, marca, modelo, anio, horometro, costo_hora_bs,
                                                 intervalo_mant_horas, ultimo_mant_horas)
                VALUES (?, ?, ?, ?, ?, ?, ?, coalesce(?, 250), ?) RETURNING id_maquina""", Long.class,
                nombre.trim(), tipo, vacio(marca), vacio(modelo), anio, h, costoHoraBs, intervalo, h);
        return obtener(id);
    }

    @Transactional
    @Auditable(entidad = "MAQUINA", accion = "EDITAR")
    public Maquina editar(Long id, String nombre, String tipo, String marca, String modelo, Integer anio,
                          BigDecimal costoHoraBs, BigDecimal intervalo, boolean activa) {
        obtener(id);
        jdbc.update("""
                UPDATE agrocontrol.maquina SET nombre = ?, tipo = ?, marca = ?, modelo = ?, anio = ?, costo_hora_bs = ?,
                       intervalo_mant_horas = coalesce(?, intervalo_mant_horas), activa = ? WHERE id_maquina = ?""",
                nombre.trim(), tipo, vacio(marca), vacio(modelo), anio, costoHoraBs, intervalo, activa, id);
        return obtener(id);
    }

    /**
     * Horas trabajadas (suman al horómetro) y, si se cargó diésel del tanque propio, su salida del almacén.
     * Con campaña, las horas y el diésel van a su costo.
     */
    @Transactional
    @Auditable(entidad = "USO_MAQUINA", accion = "REGISTRAR")
    public Uso registrarUso(Long maquinaId, Long campanaId, LocalDate fecha, BigDecimal horas, BigDecimal hectareas,
                            BigDecimal dieselL, Long insumoDieselId, String tarea, String operador, Long usuarioId) {
        return registrarUso(maquinaId, campanaId, fecha, horas, hectareas, dieselL, insumoDieselId, null, tarea, operador, usuarioId);
    }

    /** Con almacenId, el diésel sale de ese depósito (por ejemplo, el tanque) y se valida que alcance. */
    @Transactional
    @Auditable(entidad = "USO_MAQUINA", accion = "REGISTRAR")
    public Uso registrarUso(Long maquinaId, Long campanaId, LocalDate fecha, BigDecimal horas, BigDecimal hectareas,
                            BigDecimal dieselL, Long insumoDieselId, Long almacenId, String tarea, String operador, Long usuarioId) {
        Maquina m = obtener(maquinaId);
        if (!m.activa()) throw new IllegalArgumentException("La máquina está dada de baja");
        if (campanaId != null && jdbc.queryForObject("SELECT count(*) FROM agrocontrol.campana WHERE id_campana = ?",
                Integer.class, campanaId) == 0) {
            throw new RecursoNoEncontradoException("No existe la campaña " + campanaId);
        }
        Long movimientoId = null;
        if (dieselL != null && insumoDieselId != null) {
            Insumo combustible = inventario.obtenerInsumo(insumoDieselId);
            if (combustible.getCategoria() != CategoriaInsumo.COMBUSTIBLE) {
                throw new IllegalArgumentException("El insumo elegido no es un combustible");
            }
            MovimientoInsumo salida = inventario.registrarMovimiento(insumoDieselId, TipoMovimiento.SALIDA, dieselL,
                    "Carga a " + m.nombre(), usuarioId);
            movimientoId = salida.getId();
            almacenes.ubicar(movimientoId, almacenId);
        }
        Long id = jdbc.queryForObject("""
                INSERT INTO agrocontrol.uso_maquina (id_maquina, id_campana, fecha, horas, hectareas, diesel_l,
                                                     id_movimiento, tarea, operador, id_usuario)
                VALUES (?, ?, coalesce(?, current_date), ?, ?, ?, ?, ?, ?, ?) RETURNING id_uso""", Long.class,
                maquinaId, campanaId, fecha, horas, hectareas, dieselL, movimientoId, vacio(tarea), vacio(operador), usuarioId);
        jdbc.update("UPDATE agrocontrol.maquina SET horometro = horometro + ? WHERE id_maquina = ?", horas, maquinaId);
        return jdbc.queryForObject("SELECT * FROM agrocontrol.uso_maquina WHERE id_uso = ?", USO, id);
    }

    @Transactional
    @Auditable(entidad = "MANTENIMIENTO", accion = "REGISTRAR")
    public Mantenimiento registrarMantenimiento(Long maquinaId, LocalDate fecha, BigDecimal horometro, String tipo,
                                                String descripcion, BigDecimal costoBs, Long usuarioId) {
        Maquina m = obtener(maquinaId);
        BigDecimal h = horometro == null ? m.horometro() : horometro;
        Long id = jdbc.queryForObject("""
                INSERT INTO agrocontrol.mantenimiento (id_maquina, fecha, horometro, tipo, descripcion, costo_bs, id_usuario)
                VALUES (?, coalesce(?, current_date), ?, ?, ?, ?, ?) RETURNING id_mantenimiento""", Long.class,
                maquinaId, fecha, h, tipo, descripcion.trim(), costoBs, usuarioId);
        // El horómetro nunca baja; el preventivo reinicia la cuenta del próximo
        jdbc.update("UPDATE agrocontrol.maquina SET horometro = greatest(horometro, ?) WHERE id_maquina = ?", h, maquinaId);
        if ("PREVENTIVO".equals(tipo)) {
            jdbc.update("UPDATE agrocontrol.maquina SET ultimo_mant_horas = ? WHERE id_maquina = ?", h, maquinaId);
        }
        return jdbc.queryForObject("SELECT * FROM agrocontrol.mantenimiento WHERE id_mantenimiento = ?", MANT, id);
    }

    @Transactional(readOnly = true)
    public Map<String, Object> historial(Long maquinaId) {
        obtener(maquinaId);
        return Map.of(
                "usos", jdbc.query("SELECT * FROM agrocontrol.uso_maquina WHERE id_maquina = ? ORDER BY fecha DESC, id_uso DESC",
                        USO, maquinaId),
                "mantenimientos", jdbc.query("""
                        SELECT * FROM agrocontrol.mantenimiento WHERE id_maquina = ?
                        ORDER BY fecha DESC, id_mantenimiento DESC""", MANT, maquinaId),
                "resumen", jdbc.queryForMap("""
                        SELECT coalesce(sum(horas), 0) AS horas, coalesce(sum(diesel_l), 0) AS diesel_l,
                               coalesce(sum(hectareas), 0) AS hectareas,
                               CASE WHEN sum(horas) > 0 THEN round(sum(diesel_l) / sum(horas), 2) END AS litros_por_hora,
                               CASE WHEN sum(hectareas) > 0 THEN round(sum(diesel_l) / sum(hectareas), 2) END AS litros_por_ha
                        FROM agrocontrol.uso_maquina WHERE id_maquina = ?""", maquinaId));
    }

    static Long largo(java.sql.ResultSet rs, String columna) throws java.sql.SQLException {
        Object v = rs.getObject(columna);
        return v == null ? null : ((Number) v).longValue();
    }

    static String vacio(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}

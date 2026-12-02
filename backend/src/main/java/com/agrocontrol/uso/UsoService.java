package com.agrocontrol.uso;

import com.agrocontrol.auditoria.application.Auditable;
import com.agrocontrol.insumo.domain.CategoriaInsumo;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.text.NumberFormat;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

/** Lo que hace fácil empezar y seguir usando la app: progreso de arranque, resumen semanal e importación desde Excel. */
@Service
public class UsoService {

    public record Progreso(int predios, int parcelas, int parcelasUbicadas, int insumosConStock, int campanas, int labores,
                           int usuarios, int maquinas) {
    }

    public record Resumen(LocalDate desde, LocalDate hasta, List<String> hecho, List<String> viene, List<String> atencion, String texto) {
    }

    public record FilaInsumo(String nombre, String unidad, String categoria, BigDecimal stock, BigDecimal stockMinimo,
                             BigDecimal precioBs, String codigo, String marca) {
    }

    public record FilaParcela(String predio, String ubicacion, String codigo, BigDecimal areaHa) {
    }

    public record Importacion(int creados, int actualizados, List<String> errores) {
        public Long getId() { return null; }
    }

    private final JdbcTemplate jdbc;

    public UsoService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @Transactional(readOnly = true)
    public Progreso progreso() {
        return jdbc.queryForObject("""
                SELECT (SELECT count(*) FROM agrocontrol.predio), (SELECT count(*) FROM agrocontrol.parcela),
                       (SELECT count(*) FROM agrocontrol.parcela WHERE latitud IS NOT NULL),
                       (SELECT count(*) FROM agrocontrol.insumo WHERE stock_actual > 0),
                       (SELECT count(*) FROM agrocontrol.campana), (SELECT count(*) FROM agrocontrol.labor),
                       (SELECT count(*) FROM agrocontrol.usuario), (SELECT count(*) FROM agrocontrol.maquina)""",
                (rs, i) -> new Progreso(rs.getInt(1), rs.getInt(2), rs.getInt(3), rs.getInt(4), rs.getInt(5), rs.getInt(6),
                        rs.getInt(7), rs.getInt(8)));
    }

    // ---------- Resumen semanal ----------

    @Transactional(readOnly = true)
    public Resumen resumenSemanal(LocalDate hoy) {
        LocalDate desde = hoy.minusDays(7);
        NumberFormat bs = NumberFormat.getIntegerInstance(Locale.forLanguageTag("es-BO"));
        DateTimeFormatter dia = DateTimeFormatter.ofPattern("EEE d/M", Locale.forLanguageTag("es"));
        List<String> hecho = new ArrayList<>(), viene = new ArrayList<>(), atencion = new ArrayList<>();

        int ejecutadas = jdbc.queryForObject("SELECT count(*) FROM agrocontrol.labor WHERE fecha_ejecucion BETWEEN ? AND ?", Integer.class, desde, hoy);
        if (ejecutadas > 0) hecho.add(ejecutadas + " labor(es) ejecutada(s)");
        BigDecimal horas = jdbc.queryForObject("SELECT coalesce(sum(horas), 0) FROM agrocontrol.uso_maquina WHERE fecha BETWEEN ? AND ?", BigDecimal.class, desde, hoy);
        BigDecimal diesel = jdbc.queryForObject("SELECT coalesce(sum(diesel_l), 0) FROM agrocontrol.uso_maquina WHERE fecha BETWEEN ? AND ?", BigDecimal.class, desde, hoy);
        if (horas.signum() > 0) hecho.add(horas.stripTrailingZeros().toPlainString() + " h de máquina y " + bs.format(diesel) + " L de diésel");
        BigDecimal cosecha = jdbc.queryForObject("""
                SELECT coalesce(sum(CASE WHEN lower(unidad_medida) IN ('t', 'tn', 'ton') THEN cantidad
                                         WHEN lower(unidad_medida) = 'kg' THEN cantidad / 1000 ELSE 0 END), 0)
                FROM agrocontrol.cosecha WHERE fecha BETWEEN ? AND ? AND NOT anulado""", BigDecimal.class, desde, hoy);
        if (cosecha.signum() > 0) hecho.add(cosecha.stripTrailingZeros().toPlainString() + " t cosechadas");
        BigDecimal gastado = jdbc.queryForObject("""
                SELECT (SELECT coalesce(sum(monto_bs), 0) FROM agrocontrol.gasto_campana WHERE fecha BETWEEN ? AND ?)
                     + (SELECT coalesce(sum(monto_bs), 0) FROM agrocontrol.jornal WHERE fecha BETWEEN ? AND ?)
                     + (SELECT coalesce(sum(monto_bs), 0) FROM agrocontrol.servicio_contratista WHERE fecha BETWEEN ? AND ?)
                     + (SELECT coalesce(sum(cantidad * precio_unitario_bs), 0) FROM agrocontrol.movimiento_insumo
                        WHERE tipo = 'ENTRADA' AND NOT anulado AND fecha::date BETWEEN ? AND ?)""",
                BigDecimal.class, desde, hoy, desde, hoy, desde, hoy, desde, hoy);
        if (gastado.signum() > 0) hecho.add("Bs " + bs.format(gastado) + " en compras y gastos");

        jdbc.query("""
                SELECT l.tipo, l.fecha_plan, pr.nombre || ' ' || p.codigo FROM agrocontrol.labor l
                JOIN agrocontrol.parcela p ON p.id_parcela = l.id_parcela JOIN agrocontrol.predio pr ON pr.id_predio = p.id_predio
                WHERE l.estado IN ('PLANIFICADA', 'ASIGNADA', 'EN_CURSO') AND l.fecha_plan BETWEEN ? AND ?
                ORDER BY l.fecha_plan LIMIT 8""", (rs) -> {
            viene.add(rs.getObject(2, LocalDate.class).format(dia) + ": " + rs.getString(1).toLowerCase().replace('_', ' ') + " en " + rs.getString(3));
        }, hoy, hoy.plusDays(7));
        jdbc.query("""
                SELECT proveedor, monto_bs - pagado_bs, vence FROM agrocontrol.cuenta_por_pagar
                WHERE pagado_bs < monto_bs AND vence <= ? ORDER BY vence LIMIT 5""", (rs) -> {
            LocalDate vence = rs.getObject(3, LocalDate.class);
            (vence.isBefore(hoy) ? atencion : viene).add((vence.isBefore(hoy) ? "Pago VENCIDO a " : "Pagar a ") + rs.getString(1)
                    + " Bs " + bs.format(rs.getBigDecimal(2)) + " (" + vence.format(dia) + ")");
        }, hoy.plusDays(7));

        int atrasadas = jdbc.queryForObject("SELECT count(*) FROM agrocontrol.labor WHERE estado IN ('PLANIFICADA', 'ASIGNADA') AND fecha_plan < ?", Integer.class, hoy);
        if (atrasadas > 0) atencion.add(atrasadas + " labor(es) atrasada(s)");
        jdbc.query("SELECT nombre FROM agrocontrol.insumo WHERE stock_minimo > 0 AND stock_actual <= stock_minimo ORDER BY nombre LIMIT 6",
                (rs) -> { atencion.add("Stock bajo: " + rs.getString(1)); });
        int abiertas = jdbc.queryForObject("SELECT count(*) FROM agrocontrol.incidencia WHERE estado IN ('ABIERTA', 'EN_ATENCION')", Integer.class);
        if (abiertas > 0) atencion.add(abiertas + " incidencia(s) sin resolver");
        jdbc.query("""
                SELECT i.nombre, l.vencimiento FROM agrocontrol.lote_vigente l JOIN agrocontrol.insumo i USING (id_insumo)
                WHERE l.vencimiento <= ? AND l.queda > 0 ORDER BY l.vencimiento LIMIT 3""",
                (rs) -> { atencion.add("Vence " + rs.getString(1) + " el " + rs.getObject(2, LocalDate.class).format(dia)); }, hoy.plusDays(30));
        jdbc.query("SELECT nombre FROM agrocontrol.maquina WHERE activa AND horometro >= ultimo_mant_horas + intervalo_mant_horas",
                (rs) -> { atencion.add("Mantenimiento vencido: " + rs.getString(1)); });

        String empresa = jdbc.queryForObject("SELECT nombre FROM agrocontrol.empresa", String.class);
        StringBuilder t = new StringBuilder("*" + empresa + " · semana al " + hoy.format(DateTimeFormatter.ofPattern("d/M/yyyy")) + "*\n");
        seccion(t, "✅ Lo que se hizo", hecho, "Sin movimientos cargados");
        seccion(t, "📅 Lo que viene", viene, "Nada planificado");
        seccion(t, "⚠️ Atención", atencion, "Todo en orden");
        return new Resumen(desde, hoy, hecho, viene, atencion, t.toString().trim());
    }

    private static void seccion(StringBuilder t, String titulo, List<String> items, String vacio) {
        t.append('\n').append(titulo).append('\n');
        if (items.isEmpty()) t.append("• ").append(vacio).append('\n');
        items.forEach(i -> t.append("• ").append(i).append('\n'));
    }

    // ---------- Importar desde Excel ----------

    /** Crea los insumos que no existen y actualiza los que sí (por nombre). El stock inicial entra como saldo inicial. */
    @Transactional
    @Auditable(entidad = "INSUMO", accion = "IMPORTAR")
    public Importacion importarInsumos(List<FilaInsumo> filas, Long usuarioId) {
        if (filas.size() > 2000) throw new IllegalArgumentException("Máximo 2.000 filas por importación");
        List<String> errores = new ArrayList<>();
        int creados = 0, actualizados = 0;
        Map<String, Integer> vistos = new HashMap<>();
        for (int i = 0; i < filas.size(); i++) {
            FilaInsumo f = filas.get(i);
            String fila = "Fila " + (i + 2) + ": ";
            if (f.nombre() == null || f.nombre().isBlank()) { errores.add(fila + "falta el nombre"); continue; }
            String nombre = f.nombre().trim();
            if (vistos.put(nombre.toLowerCase(Locale.ROOT), i) != null) { errores.add(fila + "\"" + nombre + "\" está repetido"); continue; }
            String categoria = categoria(f.categoria());
            String unidad = f.unidad() == null || f.unidad().isBlank() ? "unidad" : f.unidad().trim();
            if ((f.stock() != null && f.stock().signum() < 0) || (f.precioBs() != null && f.precioBs().signum() < 0)) {
                errores.add(fila + "stock y precio no pueden ser negativos"); continue;
            }
            List<Long> existe = jdbc.queryForList("SELECT id_insumo FROM agrocontrol.insumo WHERE lower(nombre) = lower(?)", Long.class, nombre);
            Long id;
            if (existe.isEmpty()) {
                id = jdbc.queryForObject("""
                        INSERT INTO agrocontrol.insumo (nombre, unidad_medida, categoria, stock_minimo, codigo, marca)
                        VALUES (?, ?, ?, coalesce(?, 0), ?, ?) RETURNING id_insumo""", Long.class,
                        nombre, unidad, categoria, f.stockMinimo(), vacio(f.codigo()), vacio(f.marca()));
                creados++;
            } else {
                id = existe.get(0);
                jdbc.update("""
                        UPDATE agrocontrol.insumo SET categoria = ?, stock_minimo = coalesce(?, stock_minimo),
                               codigo = coalesce(?, codigo), marca = coalesce(?, marca) WHERE id_insumo = ?""",
                        categoria, f.stockMinimo(), vacio(f.codigo()), vacio(f.marca()), id);
                actualizados++;
            }
            if (f.stock() != null && f.stock().signum() > 0) {
                jdbc.update("""
                        INSERT INTO agrocontrol.movimiento_insumo (id_insumo, tipo, cantidad, motivo, id_usuario, origen, precio_unitario_bs)
                        VALUES (?, 'ENTRADA', ?, 'Saldo inicial (importado de Excel)', ?, 'AJUSTE', ?)""", id, f.stock(), usuarioId, f.precioBs());
                jdbc.update("UPDATE agrocontrol.insumo SET stock_actual = stock_actual + ? WHERE id_insumo = ?", f.stock(), id);
            }
        }
        return new Importacion(creados, actualizados, errores);
    }

    /** Crea los predios que falten y sus parcelas (predio + código no se repite). */
    @Transactional
    @Auditable(entidad = "PARCELA", accion = "IMPORTAR")
    public Importacion importarParcelas(List<FilaParcela> filas) {
        if (filas.size() > 2000) throw new IllegalArgumentException("Máximo 2.000 filas por importación");
        List<String> errores = new ArrayList<>();
        int creados = 0, actualizados = 0;
        for (int i = 0; i < filas.size(); i++) {
            FilaParcela f = filas.get(i);
            String fila = "Fila " + (i + 2) + ": ";
            if (f.predio() == null || f.predio().isBlank() || f.codigo() == null || f.codigo().isBlank()) {
                errores.add(fila + "faltan el predio o el código de la parcela"); continue;
            }
            if (f.areaHa() != null && f.areaHa().signum() <= 0) { errores.add(fila + "las hectáreas deben ser mayores que cero"); continue; }
            List<Long> predio = jdbc.queryForList("SELECT id_predio FROM agrocontrol.predio WHERE lower(nombre) = lower(?)", Long.class, f.predio().trim());
            Long idPredio = predio.isEmpty()
                    ? jdbc.queryForObject("INSERT INTO agrocontrol.predio (nombre, ubicacion) VALUES (?, ?) RETURNING id_predio", Long.class,
                    f.predio().trim(), vacio(f.ubicacion()))
                    : predio.get(0);
            int cambiadas = jdbc.update("UPDATE agrocontrol.parcela SET area_ha = coalesce(?, area_ha) WHERE id_predio = ? AND lower(codigo) = lower(?)",
                    f.areaHa(), idPredio, f.codigo().trim());
            if (cambiadas > 0) { actualizados++; continue; }
            jdbc.update("INSERT INTO agrocontrol.parcela (id_predio, codigo, area_ha) VALUES (?, ?, ?)", idPredio, f.codigo().trim(), f.areaHa());
            creados++;
        }
        return new Importacion(creados, actualizados, errores);
    }

    private static String categoria(String texto) {
        if (texto == null || texto.isBlank()) return CategoriaInsumo.OTRO.name();
        String t = java.text.Normalizer.normalize(texto.trim().toUpperCase(Locale.ROOT), java.text.Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        for (CategoriaInsumo c : CategoriaInsumo.values()) if (t.startsWith(c.name().substring(0, Math.min(5, c.name().length())))) return c.name();
        if (t.startsWith("COMBUST") || t.equals("DIESEL")) return "COMBUSTIBLE";
        if (t.startsWith("ACEITE") || t.startsWith("GRASA")) return "LUBRICANTE";
        if (t.startsWith("HERBIC") || t.startsWith("FUNGIC") || t.startsWith("INSECT")) return "AGROQUIMICO";
        return CategoriaInsumo.OTRO.name();
    }

    private static String vacio(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}

package com.agrocontrol.origen;

import com.agrocontrol.auditoria.application.Auditable;
import com.agrocontrol.shared.domain.RecursoNoEncontradoException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;

/**
 * AgroControl Origen: trazabilidad de un lote de grano con un QR.
 * <p>
 * La parte interna (emitir, listar, desactivar) corre con la empresa del usuario y RLS.
 * La parte pública ({@link #publico}) corre sin usuario, como dueño de la base: por eso cada consulta
 * filtra a mano por la empresa del lote y solo devuelve lo que el productor eligió mostrar.
 */
@Service
public class OrigenService {

    /** Lo que se sella con la huella: si algo de esto cambia después de emitir, la página lo dice. */
    public record Contenido(String cultivo, String variedad, String empresa, String predio, String municipio, String parcela,
                            BigDecimal areaHa, BigDecimal latitud, BigDecimal longitud, LocalDate siembra,
                            LocalDate cosechaDesde, LocalDate cosechaHasta, BigDecimal cosechadoT, BigDecimal rendimientoTHa,
                            BigDecimal humedadPct, BigDecimal impurezasPct, List<Aplicacion> aplicaciones, List<Etapa> etapas) {
    }

    /** Un producto aplicado al lote. carenciaOk null = el producto no tiene carencia cargada. */
    public record Aplicacion(LocalDate fecha, String labor, String producto, String categoria, String principioActivo,
                             BigDecimal cantidad, String unidad, BigDecimal dosisPorHa, Integer carenciaDias,
                             Integer diasHastaCosecha, Boolean carenciaOk) {
    }

    public record Etapa(LocalDate fecha, String tipo) {
    }

    public record Verificacion(String huella, boolean intacto, int visitas, LocalDateTime emitido) {
    }

    public record Resumen(int aplicaciones, int agroquimicos, Integer diasDesdeUltimoAgroquimico, boolean carenciaCumplida,
                          int sinCarenciaCargada) {
    }

    public record Publico(String codigo, BigDecimal toneladas, String destino, Contenido contenido, Resumen resumen,
                          Verificacion verificacion) {
    }

    public record Lote(Long id, String token, String codigo, Long campanaId, BigDecimal toneladas, String destino,
                       boolean mostrarEmpresa, boolean mostrarUbicacion, boolean activo, int visitas, LocalDateTime ultimaVisita,
                       LocalDateTime creadoEn, boolean intacto) {
        public Long getId() { return id; }
    }

    public record ProductoCampana(Long insumoId, String nombre, String categoria, String principioActivo, Integer carenciaDias) {
        public Long getId() { return insumoId; }
    }

    private static final SecureRandom AZAR = new SecureRandom();

    private final JdbcTemplate jdbc;

    public OrigenService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // ---------- Interno (con usuario) ----------

    @Transactional
    @Auditable(entidad = "LOTE_ORIGEN", accion = "EMITIR")
    public Lote emitir(Long campanaId, BigDecimal toneladas, String destino, boolean mostrarEmpresa, boolean mostrarUbicacion,
                       Long usuarioId) {
        Integer empresa = jdbc.query("SELECT id_empresa FROM agrocontrol.campana WHERE id_campana = ?",
                (rs, i) -> rs.getInt(1), campanaId).stream().findFirst()
                .orElseThrow(() -> new RecursoNoEncontradoException("No existe la campaña " + campanaId));
        Contenido contenido = contenido(campanaId, empresa, mostrarEmpresa, mostrarUbicacion);
        if (contenido.cosechadoT() == null || contenido.cosechadoT().signum() == 0) {
            throw new IllegalArgumentException("Registre al menos una cosecha antes de emitir el QR del lote.");
        }
        if (toneladas != null && toneladas.compareTo(contenido.cosechadoT()) > 0) {
            throw new IllegalArgumentException("El lote no puede tener más toneladas que las cosechadas ("
                    + contenido.cosechadoT().stripTrailingZeros().toPlainString() + " t).");
        }
        int anio = LocalDate.now().getYear() % 100;
        Integer siguiente = jdbc.queryForObject("SELECT count(*) + 1 FROM agrocontrol.lote_origen", Integer.class);
        String codigo = String.format("SWT-%02d-%04d", anio, siguiente);
        while (Boolean.TRUE.equals(jdbc.queryForObject(
                "SELECT EXISTS (SELECT 1 FROM agrocontrol.lote_origen WHERE codigo = ?)", Boolean.class, codigo))) {
            siguiente++;
            codigo = String.format("SWT-%02d-%04d", anio, siguiente);
        }
        Long id = jdbc.queryForObject("""
                INSERT INTO agrocontrol.lote_origen (token, codigo, id_campana, toneladas, destino, mostrar_empresa, mostrar_ubicacion,
                                                     huella, id_usuario)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id_lote_origen""", Long.class,
                token(), codigo, campanaId, toneladas, blancoANull(destino), mostrarEmpresa, mostrarUbicacion,
                huella(contenido, toneladas, destino), usuarioId);
        return lotes("WHERE l.id_lote_origen = ?", id).get(0);
    }

    @Transactional(readOnly = true)
    public List<Lote> lotesDeCampana(Long campanaId) {
        return lotes("WHERE l.id_campana = ? ORDER BY l.creado_en DESC", campanaId);
    }

    @Transactional
    @Auditable(entidad = "LOTE_ORIGEN", accion = "DESACTIVAR")
    public Lote cambiarActivo(Long id, boolean activo) {
        if (jdbc.update("UPDATE agrocontrol.lote_origen SET activo = ? WHERE id_lote_origen = ?", activo, id) == 0) {
            throw new RecursoNoEncontradoException("No existe el lote " + id);
        }
        return lotes("WHERE l.id_lote_origen = ?", id).get(0);
    }

    /** Productos usados en la campaña, para cargarles la carencia sin salir de la ficha. */
    @Transactional(readOnly = true)
    public List<ProductoCampana> productosDeCampana(Long campanaId) {
        return jdbc.query("""
                SELECT DISTINCT i.id_insumo, i.nombre, i.categoria, i.principio_activo, i.carencia_dias
                FROM agrocontrol.consumo_labor cl
                JOIN agrocontrol.labor l ON l.id_labor = cl.id_labor
                JOIN agrocontrol.insumo i ON i.id_insumo = cl.id_insumo
                WHERE l.id_campana = ? AND NOT cl.anulado AND i.categoria IN ('AGROQUIMICO', 'FERTILIZANTE', 'SEMILLA')
                ORDER BY i.categoria, i.nombre""",
                (rs, i) -> new ProductoCampana(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4),
                        (Integer) rs.getObject(5)), campanaId);
    }

    @Transactional
    @Auditable(entidad = "INSUMO", accion = "CARENCIA")
    public ProductoCampana fijarCarencia(Long insumoId, String principioActivo, Integer carenciaDias) {
        if (carenciaDias != null && (carenciaDias < 0 || carenciaDias > 365)) {
            throw new IllegalArgumentException("La carencia va de 0 a 365 días.");
        }
        int filas = jdbc.update("UPDATE agrocontrol.insumo SET principio_activo = ?, carencia_dias = ? WHERE id_insumo = ?",
                blancoANull(principioActivo), carenciaDias, insumoId);
        if (filas == 0) throw new RecursoNoEncontradoException("No existe el insumo " + insumoId);
        return jdbc.queryForObject("""
                SELECT id_insumo, nombre, categoria, principio_activo, carencia_dias FROM agrocontrol.insumo WHERE id_insumo = ?""",
                (rs, i) -> new ProductoCampana(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getString(4),
                        (Integer) rs.getObject(5)), insumoId);
    }

    // ---------- Público (sin usuario) ----------

    private record Fila(Long id, String codigo, Long campanaId, int empresa, BigDecimal toneladas, String destino,
                        boolean mostrarEmpresa, boolean mostrarUbicacion, String huella, int visitas, LocalDateTime creado) {
    }

    @Transactional
    public Publico publico(String token) {
        if (token == null || !token.matches("[A-Za-z0-9_-]{16,32}")) {
            throw new RecursoNoEncontradoException("Código no válido");
        }
        Fila f = jdbc.query("""
                        SELECT id_lote_origen, codigo, id_campana, id_empresa, toneladas, destino, mostrar_empresa, mostrar_ubicacion,
                               huella, visitas, creado_en
                        FROM agrocontrol.lote_origen WHERE token = ? AND activo""",
                (rs, i) -> new Fila(rs.getLong(1), rs.getString(2), rs.getLong(3), rs.getInt(4), rs.getBigDecimal(5),
                        rs.getString(6), rs.getBoolean(7), rs.getBoolean(8), rs.getString(9), rs.getInt(10),
                        rs.getObject(11, LocalDateTime.class)), token)
                .stream().findFirst()
                .orElseThrow(() -> new RecursoNoEncontradoException("Este código no existe o el productor lo dio de baja."));
        jdbc.update("UPDATE agrocontrol.lote_origen SET visitas = visitas + 1, ultima_visita = now() WHERE id_lote_origen = ?", f.id());
        Contenido c = contenido(f.campanaId(), f.empresa(), f.mostrarEmpresa(), f.mostrarUbicacion());
        boolean intacto = huella(c, f.toneladas(), f.destino()).equals(f.huella());
        return new Publico(f.codigo(), f.toneladas(), f.destino(), c, resumen(c),
                new Verificacion(f.huella(), intacto, f.visitas() + 1, f.creado()));
    }

    // ---------- Armado ----------

    /** Todas las consultas llevan id_empresa: en la vista pública no hay RLS que filtre. */
    Contenido contenido(Long campanaId, int empresa, boolean mostrarEmpresa, boolean mostrarUbicacion) {
        record Base(String cultivo, String variedad, String empresa, String predio, String municipio, String parcela,
                    BigDecimal areaHa, BigDecimal lat, BigDecimal lng, LocalDate inicio) {
        }
        Base b = jdbc.query("""
                        SELECT cu.nombre, c.variedad, e.nombre, pr.nombre, pr.ubicacion, p.codigo,
                               coalesce(c.area_sembrada_ha, p.area_ha), p.latitud, p.longitud, c.fecha_inicio
                        FROM agrocontrol.campana c
                        JOIN agrocontrol.cultivo cu ON cu.id_cultivo = c.id_cultivo
                        JOIN agrocontrol.parcela p ON p.id_parcela = c.id_parcela
                        JOIN agrocontrol.predio pr ON pr.id_predio = p.id_predio
                        JOIN agrocontrol.empresa e ON e.id_empresa = c.id_empresa
                        WHERE c.id_campana = ? AND c.id_empresa = ?""",
                (rs, i) -> new Base(rs.getString(1), rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5),
                        rs.getString(6), rs.getBigDecimal(7), rs.getBigDecimal(8), rs.getBigDecimal(9),
                        rs.getObject(10, LocalDate.class)), campanaId, empresa)
                .stream().findFirst()
                .orElseThrow(() -> new RecursoNoEncontradoException("No existe la campaña " + campanaId));

        record Cos(LocalDate desde, LocalDate hasta, BigDecimal toneladas, BigDecimal humedad, BigDecimal impurezas) {
        }
        Cos cos = jdbc.queryForObject("""
                        SELECT min(fecha), max(fecha),
                               sum(cantidad * CASE unidad_medida WHEN 'kg' THEN 0.001 WHEN 'qq' THEN 0.046 ELSE 1 END),
                               round(avg(humedad_pct), 1), round(avg(impurezas_pct), 1)
                        FROM agrocontrol.cosecha WHERE id_campana = ? AND id_empresa = ? AND NOT anulado""",
                (rs, i) -> new Cos(rs.getObject(1, LocalDate.class), rs.getObject(2, LocalDate.class), rs.getBigDecimal(3),
                        rs.getBigDecimal(4), rs.getBigDecimal(5)), campanaId, empresa);
        BigDecimal toneladas = cos.toneladas() == null ? null : cos.toneladas().setScale(2, RoundingMode.HALF_UP);

        List<Etapa> etapas = jdbc.query("""
                        SELECT fecha_ejecucion, tipo FROM agrocontrol.labor
                        WHERE id_campana = ? AND id_empresa = ? AND estado = 'EJECUTADA' AND fecha_ejecucion IS NOT NULL
                        ORDER BY fecha_ejecucion, id_labor""",
                (rs, i) -> new Etapa(rs.getObject(1, LocalDate.class), rs.getString(2)), campanaId, empresa);
        LocalDate siembra = etapas.stream().filter(e -> e.tipo().equalsIgnoreCase("SIEMBRA")).map(Etapa::fecha)
                .findFirst().orElse(b.inicio());

        BigDecimal area = b.areaHa();
        // Fecha de referencia para la carencia: la primera carga cosechada
        LocalDate cosechaDesde = cos.desde();
        List<Aplicacion> aplicaciones = jdbc.query("""
                        SELECT coalesce(l.fecha_ejecucion, cl.fecha::date), l.tipo, i.nombre, i.categoria, i.principio_activo,
                               sum(cl.cantidad), i.unidad_medida, i.carencia_dias
                        FROM agrocontrol.consumo_labor cl
                        JOIN agrocontrol.labor l ON l.id_labor = cl.id_labor
                        JOIN agrocontrol.insumo i ON i.id_insumo = cl.id_insumo
                        WHERE l.id_campana = ? AND cl.id_empresa = ? AND NOT cl.anulado
                          AND i.categoria IN ('SEMILLA', 'FERTILIZANTE', 'AGROQUIMICO')
                        GROUP BY 1, 2, 3, 4, 5, 7, 8
                        ORDER BY 1, 3""",
                (rs, i) -> {
                    LocalDate fecha = rs.getObject(1, LocalDate.class);
                    BigDecimal cantidad = rs.getBigDecimal(6);
                    Integer carencia = (Integer) rs.getObject(8);
                    Integer dias = cosechaDesde == null || fecha == null ? null : (int) ChronoUnit.DAYS.between(fecha, cosechaDesde);
                    Boolean ok = carencia == null || dias == null ? null : dias >= carencia;
                    BigDecimal dosis = area == null || area.signum() == 0 ? null : cantidad.divide(area, 2, RoundingMode.HALF_UP);
                    return new Aplicacion(fecha, rs.getString(2), rs.getString(3), rs.getString(4), rs.getString(5),
                            cantidad, rs.getString(7), dosis, carencia, dias, ok);
                }, campanaId, empresa);

        BigDecimal rendimiento = toneladas == null || area == null || area.signum() == 0 ? null
                : toneladas.divide(area, 2, RoundingMode.HALF_UP);
        // Ubicación a 2 decimales (~1 km): sirve para el mapa y no entrega el lote exacto
        BigDecimal lat = mostrarUbicacion && b.lat() != null ? b.lat().setScale(2, RoundingMode.HALF_UP) : null;
        BigDecimal lng = mostrarUbicacion && b.lng() != null ? b.lng().setScale(2, RoundingMode.HALF_UP) : null;
        return new Contenido(b.cultivo(), b.variedad(), mostrarEmpresa ? b.empresa() : null, mostrarEmpresa ? b.predio() : null,
                b.municipio(), mostrarEmpresa ? b.parcela() : null, area, lat, lng, siembra, cosechaDesde, cos.hasta(), toneladas,
                rendimiento, cos.humedad(), cos.impurezas(), aplicaciones, etapas);
    }

    static Resumen resumen(Contenido c) {
        List<Aplicacion> agro = c.aplicaciones().stream().filter(a -> "AGROQUIMICO".equals(a.categoria())).toList();
        Integer ultimo = agro.stream().map(Aplicacion::diasHastaCosecha).filter(d -> d != null)
                .min(Integer::compare).orElse(null);
        boolean cumple = agro.stream().noneMatch(a -> Boolean.FALSE.equals(a.carenciaOk()));
        int sinDato = (int) agro.stream().filter(a -> a.carenciaDias() == null).count();
        return new Resumen(c.aplicaciones().size(), agro.size(), ultimo, cumple, sinDato);
    }

    static String huella(Contenido c, BigDecimal toneladas, String destino) {
        // toString de records y BigDecimal sin ceros de más: igual entre llamadas con los mismos datos
        String texto = normalizar(c.toString()) + "|" + (toneladas == null ? "" : toneladas.stripTrailingZeros().toPlainString())
                + "|" + (destino == null ? "" : destino.trim());
        try {
            return HexFormat.of().formatHex(MessageDigest.getInstance("SHA-256").digest(texto.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Quita ceros finales de los números para que 10 y 10.00 den la misma huella. */
    private static String normalizar(String s) {
        return s.replaceAll("(\\d+\\.\\d*?)0+(?=\\D|$)", "$1").replaceAll("(\\d+)\\.(?=\\D|$)", "$1");
    }

    private List<Lote> lotes(String donde, Object... args) {
        List<Lote> sinHuella = jdbc.query("""
                        SELECT l.id_lote_origen, l.token, l.codigo, l.id_campana, l.toneladas, l.destino, l.mostrar_empresa,
                               l.mostrar_ubicacion, l.activo, l.visitas, l.ultima_visita, l.creado_en, l.huella, c.id_empresa
                        FROM agrocontrol.lote_origen l JOIN agrocontrol.campana c ON c.id_campana = l.id_campana
                        """ + donde,
                (rs, i) -> {
                    Contenido c = contenido(rs.getLong(4), rs.getInt(14), rs.getBoolean(7), rs.getBoolean(8));
                    boolean intacto = huella(c, rs.getBigDecimal(5), rs.getString(6)).equals(rs.getString(13));
                    return new Lote(rs.getLong(1), rs.getString(2), rs.getString(3), rs.getLong(4), rs.getBigDecimal(5),
                            rs.getString(6), rs.getBoolean(7), rs.getBoolean(8), rs.getBoolean(9), rs.getInt(10),
                            rs.getObject(11, LocalDateTime.class), rs.getObject(12, LocalDateTime.class), intacto);
                }, args);
        return sinHuella;
    }

    private static String token() {
        byte[] b = new byte[18];
        AZAR.nextBytes(b);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(b);
    }

    private static String blancoANull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}

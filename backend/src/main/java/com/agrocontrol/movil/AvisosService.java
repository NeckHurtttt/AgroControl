package com.agrocontrol.movil;

import com.agrocontrol.uso.UsoService;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Avisos al celular (Web Push). Cada minuto busca novedades en todas las empresas (corre sin usuario, como dueño
 * de la base) y avisa a quien corresponde: labor asignada al operario; incidencia grave, pago que vence mañana o
 * mantenimiento vencido al administrador y al jefe; y el lunes a la mañana el resumen de la semana.
 * Cada aviso se manda una sola vez (tabla aviso_enviado).
 */
@Service
public class AvisosService {

    private static final Logger LOG = LoggerFactory.getLogger(AvisosService.class);
    // Solo servicios push conocidos: el servidor nunca hace POST a una URL cualquiera que le manden
    private static final Set<String> SERVICIOS = Set.of("fcm.googleapis.com", "updates.push.services.mozilla.com",
            "push.services.mozilla.com", "web.push.apple.com", "wns2-by3p.notify.windows.com");

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final TransactionTemplate tx;
    private final UsoService uso;
    private final String contacto;
    private final boolean activos;
    private WebPush push;

    public AvisosService(JdbcTemplate jdbc, ObjectMapper json, TransactionTemplate tx, UsoService uso,
                         @Value("${agrocontrol.push.contacto:mailto:avisos@agrocontrol.invalid}") String contacto,
                         @Value("${agrocontrol.avisos.activos:true}") boolean activos) {
        this.jdbc = jdbc;
        this.json = json;
        this.tx = tx;
        this.uso = uso;
        this.contacto = contacto;
        this.activos = activos;
    }

    @PostConstruct
    void iniciar() {
        try {
            List<String> priv = jdbc.queryForList("SELECT valor FROM agrocontrol.config_sistema WHERE clave = 'vapid_privada'", String.class);
            List<String> pub = jdbc.queryForList("SELECT valor FROM agrocontrol.config_sistema WHERE clave = 'vapid_publica'", String.class);
            if (priv.isEmpty() || pub.isEmpty()) {
                String[] par = WebPush.nuevasClaves();
                jdbc.update("INSERT INTO agrocontrol.config_sistema (clave, valor) VALUES ('vapid_privada', ?), ('vapid_publica', ?) ON CONFLICT DO NOTHING",
                        par[0], par[1]);
                priv = List.of(par[0]);
                pub = List.of(par[1]);
            }
            push = new WebPush(priv.get(0), pub.get(0), contacto);
        } catch (Exception e) {
            LOG.warn("Avisos push desactivados: {}", e.getMessage());
        }
    }

    public String clavePublica() {
        if (push == null) throw new IllegalStateException("Los avisos no están disponibles en este servidor");
        return push.clavePublica();
    }

    public void suscribir(String endpoint, String p256dh, String auth, Long usuarioId) {
        java.net.URI uri = java.net.URI.create(endpoint);
        if (!"https".equals(uri.getScheme()) || SERVICIOS.stream().noneMatch(h -> uri.getHost().equals(h) || uri.getHost().endsWith(".notify.windows.com"))) {
            throw new IllegalArgumentException("Servicio de avisos no admitido");
        }
        jdbc.update("""
                INSERT INTO agrocontrol.suscripcion_push (endpoint, p256dh, auth, id_usuario) VALUES (?, ?, ?, ?)
                ON CONFLICT (endpoint) DO UPDATE SET p256dh = excluded.p256dh, auth = excluded.auth, id_usuario = excluded.id_usuario""",
                endpoint, p256dh, auth, usuarioId);
    }

    public void desuscribir(String endpoint) {
        jdbc.update("DELETE FROM agrocontrol.suscripcion_push WHERE endpoint = ?", endpoint);
    }

    /** Manda un aviso de prueba a los dispositivos del usuario. Devuelve a cuántos. */
    public int probar(Long usuarioId) {
        return enviarA(jdbc.queryForList("SELECT endpoint, p256dh, auth FROM agrocontrol.suscripcion_push WHERE id_usuario = ?", usuarioId),
                "AgroControl", "Los avisos funcionan en este dispositivo ✅", "/");
    }

    @Scheduled(initialDelayString = "${agrocontrol.avisos.inicio-ms:60000}", fixedDelayString = "${agrocontrol.avisos.cada-ms:60000}")
    public void revisar() {
        if (!activos || push == null) return;
        try {
            // Labor asignada (en los últimos 2 días y que todavía no pasó)
            jdbc.queryForList("""
                    SELECT a.id_labor, a.id_usuario, l.tipo, l.fecha_plan, pr.nombre || ' ' || p.codigo AS lugar
                    FROM agrocontrol.asignacion_labor a JOIN agrocontrol.labor l USING (id_labor)
                    JOIN agrocontrol.parcela p ON p.id_parcela = l.id_parcela JOIN agrocontrol.predio pr ON pr.id_predio = p.id_predio
                    WHERE a.asignado_en > now() - interval '2 days' AND l.estado IN ('ASIGNADA', 'PLANIFICADA') AND l.fecha_plan >= current_date - 1""")
                    .forEach(r -> avisarUnaVez("asig-" + r.get("id_labor") + "-" + r.get("id_usuario"),
                            "SELECT endpoint, p256dh, auth FROM agrocontrol.suscripcion_push WHERE id_usuario = " + ((Number) r.get("id_usuario")).longValue(),
                            "Nueva labor: " + texto(r.get("tipo")), r.get("lugar") + " · " + r.get("fecha_plan"), "/labores"));
            // Incidencia grave nueva
            jdbc.queryForList("""
                    SELECT i.id_incidencia, i.id_empresa, i.tipo, i.descripcion FROM agrocontrol.incidencia i
                    WHERE i.gravedad = 'ALTA' AND i.estado = 'ABIERTA' AND i.fecha > now() - interval '1 day'""")
                    .forEach(r -> avisarUnaVez("inc-" + r.get("id_incidencia"), jefes(r.get("id_empresa")),
                            "⚠️ Incidencia grave: " + texto(r.get("tipo")), recortar((String) r.get("descripcion")), "/incidencias"));
            // Pago que vence mañana
            jdbc.queryForList("""
                    SELECT id_cuenta, id_empresa, proveedor, monto_bs - pagado_bs AS saldo, vence FROM agrocontrol.cuenta_por_pagar
                    WHERE pagado_bs < monto_bs AND vence = current_date + 1""")
                    .forEach(r -> avisarUnaVez("pago-" + r.get("id_cuenta") + "-" + r.get("vence"), jefes(r.get("id_empresa")),
                            "Pago mañana: " + r.get("proveedor"), "Bs " + r.get("saldo"), "/finanzas"));
            // Mantenimiento vencido
            jdbc.queryForList("""
                    SELECT id_maquina, id_empresa, nombre, ultimo_mant_horas FROM agrocontrol.maquina
                    WHERE activa AND horometro >= ultimo_mant_horas + intervalo_mant_horas""")
                    .forEach(r -> avisarUnaVez("mant-" + r.get("id_maquina") + "-" + r.get("ultimo_mant_horas"), jefes(r.get("id_empresa")),
                            "🔧 Mantenimiento vencido", String.valueOf(r.get("nombre")), "/maquinaria"));
            // Lunes de 7 a 8: resumen de la semana
            LocalDateTime ahora = LocalDateTime.now();
            if (ahora.getDayOfWeek() == DayOfWeek.MONDAY && ahora.getHour() == 7) resumenesSemanales(ahora.toLocalDate());
            jdbc.update("DELETE FROM agrocontrol.envio_idempotente WHERE creado_en < now() - interval '30 days'");
        } catch (Exception e) {
            LOG.warn("Revisión de avisos falló: {}", e.getMessage());
        }
    }

    private void resumenesSemanales(LocalDate hoy) {
        for (Long empresa : jdbc.queryForList("SELECT id_empresa FROM agrocontrol.empresa WHERE activa", Long.class)) {
            String clave = "resumen-" + empresa + "-" + hoy;
            if (yaEnviado(clave)) continue;
            // El resumen se arma con los datos de esa empresa sola: misma barrera (RLS) que un usuario
            String texto = tx.execute(estado -> {
                jdbc.queryForObject("SELECT set_config('app.empresa', ?, true)", String.class, String.valueOf(empresa));
                jdbc.execute("SET LOCAL ROLE agrocontrol_app");
                return uso.resumenSemanal(hoy).texto();
            });
            String cuerpo = texto == null ? "" : texto.replace("*", "").lines().skip(1).filter(l -> !l.isBlank()).limit(6)
                    .reduce((a, b) -> a + "\n" + b).orElse("");
            avisarUnaVez(clave, jefes(empresa), "Resumen de la semana", cuerpo, "/");
        }
    }

    private String jefes(Object empresa) {
        return """
                SELECT s.endpoint, s.p256dh, s.auth FROM agrocontrol.suscripcion_push s
                JOIN agrocontrol.usuario u ON u.id_usuario = s.id_usuario JOIN agrocontrol.rol r ON r.id_rol = u.id_rol
                WHERE u.activo AND r.nombre IN ('ADMINISTRADOR', 'JEFE_DE_CAMPO') AND s.id_empresa = """ + ((Number) empresa).longValue();
    }

    private boolean yaEnviado(String clave) {
        return jdbc.update("INSERT INTO agrocontrol.aviso_enviado (clave) VALUES (?) ON CONFLICT DO NOTHING", clave) == 0;
    }

    private void avisarUnaVez(String clave, String destinos, String titulo, String cuerpo, String url) {
        if (yaEnviado(clave)) return;
        enviarA(jdbc.queryForList(destinos), titulo, cuerpo, url);
    }

    private int enviarA(List<Map<String, Object>> destinos, String titulo, String cuerpo, String url) {
        int enviados = 0;
        for (Map<String, Object> d : destinos) {
            String endpoint = (String) d.get("endpoint");
            try {
                String mensaje = json.writeValueAsString(Map.of("titulo", titulo, "cuerpo", cuerpo == null ? "" : cuerpo, "url", url));
                int estado = push.enviar(endpoint, (String) d.get("p256dh"), (String) d.get("auth"), mensaje);
                if (estado == 404 || estado == 410) desuscribir(endpoint);
                else if (estado < 300) enviados++;
            } catch (Exception e) {
                LOG.debug("Aviso no enviado a {}: {}", endpoint, e.getMessage());
            }
        }
        return enviados;
    }

    private static String texto(Object v) {
        return v == null ? "" : v.toString().toLowerCase().replace('_', ' ');
    }

    private static String recortar(String s) {
        return s == null ? "" : s.length() > 120 ? s.substring(0, 117) + "..." : s;
    }
}

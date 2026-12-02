package com.agrocontrol.auth.infrastructure.security;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Frena la adivinación de contraseñas: tras N fallos seguidos de una misma cuenta o de una misma IP,
 * el login queda bloqueado un rato. Vive en memoria: alcanza para una sola instancia del servidor.
 */
@Component
public class LimiteIntentosLogin {

    private record Contador(int fallos, Instant desde) {}

    private final ConcurrentHashMap<String, Contador> contadores = new ConcurrentHashMap<>();
    private final int maxFallos;
    private final Duration ventana;
    private final Clock reloj;

    @Autowired
    public LimiteIntentosLogin(@Value("${agrocontrol.login.max-fallos:5}") int maxFallos,
                               @Value("${agrocontrol.login.bloqueo-minutos:15}") long minutos) {
        this(maxFallos, Duration.ofMinutes(minutos), Clock.systemUTC());
    }

    LimiteIntentosLogin(int maxFallos, Duration ventana, Clock reloj) {
        this.maxFallos = maxFallos;
        this.ventana = ventana;
        this.reloj = reloj;
    }

    /** Minutos que faltan si la cuenta o la IP están bloqueadas; 0 si puede intentar. */
    public long minutosBloqueado(String email, String ip) {
        // La IP tolera más fallos: varios trabajadores de una estancia pueden salir por la misma conexión
        return Math.max(restante(claveEmail(email), maxFallos), restante(claveIp(ip), maxFallos * 4));
    }

    public void registrarFallo(String email, String ip) {
        sumar(claveEmail(email));
        sumar(claveIp(ip));
    }

    public void registrarExito(String email, String ip) {
        // Solo la cuenta: si limpiara la IP, un atacante la reiniciaría entrando con su propia cuenta
        contadores.remove(claveEmail(email));
    }

    private long restante(String clave, int limite) {
        Contador c = contadores.get(clave);
        if (c == null) return 0;
        Instant fin = c.desde().plus(ventana);
        Instant ahora = reloj.instant();
        if (!ahora.isBefore(fin)) {
            contadores.remove(clave, c);
            return 0;
        }
        if (c.fallos() < limite) return 0;
        return Math.max(1, Duration.between(ahora, fin).toMinutes() + 1);
    }

    private void sumar(String clave) {
        Instant ahora = reloj.instant();
        contadores.compute(clave, (k, c) -> c == null || !ahora.isBefore(c.desde().plus(ventana))
                ? new Contador(1, ahora)
                : new Contador(c.fallos() + 1, c.desde()));
        if (contadores.size() > 50_000) {
            contadores.entrySet().removeIf(e -> !ahora.isBefore(e.getValue().desde().plus(ventana)));
        }
    }

    private static String claveEmail(String email) {
        return "e:" + (email == null ? "" : email.trim().toLowerCase(Locale.ROOT));
    }

    private static String claveIp(String ip) {
        return "i:" + (ip == null ? "" : ip);
    }
}

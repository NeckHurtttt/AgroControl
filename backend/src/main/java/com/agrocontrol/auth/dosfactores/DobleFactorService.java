package com.agrocontrol.auth.dosfactores;

import com.agrocontrol.shared.domain.ConflictoException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@Service
public class DobleFactorService {

    public record Alta(String secreto, String enlace) {
    }

    /** El login pidió código y no vino: el front muestra el campo y reintenta. */
    public static class CodigoRequeridoException extends RuntimeException {
        public CodigoRequeridoException() {
            super("Ingrese el código de 6 dígitos de su app autenticadora.");
        }
    }

    public static class CodigoInvalidoException extends RuntimeException {
        public CodigoInvalidoException() {
            super("El código no es correcto o ya se usó. Espere el siguiente.");
        }
    }

    private final JdbcTemplate jdbc;

    public DobleFactorService(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Se llama después de validar la contraseña. Corre en el login (sin empresa: ve todos los usuarios). */
    @Transactional
    public void verificarEnLogin(String email, String codigo) {
        List<Map<String, Object>> u = jdbc.queryForList("""
                SELECT id_usuario, totp_secreto, totp_ultimo_paso FROM agrocontrol.usuario
                WHERE lower(email) = lower(?) AND totp_activo FOR UPDATE""", email.trim());
        if (u.isEmpty()) return;
        if (codigo == null || codigo.isBlank()) throw new CodigoRequeridoException();
        validarYConsumir(u.get(0), codigo.trim());
    }

    @Transactional
    public Alta iniciar(Long usuarioId) {
        Map<String, Object> u = jdbc.queryForMap("SELECT email, totp_activo FROM agrocontrol.usuario WHERE id_usuario = ?", usuarioId);
        if (Boolean.TRUE.equals(u.get("totp_activo"))) throw new ConflictoException("El doble factor ya está activo");
        String secreto = Totp.nuevoSecreto();
        jdbc.update("UPDATE agrocontrol.usuario SET totp_secreto = ? WHERE id_usuario = ?", secreto, usuarioId);
        String cuenta = java.net.URLEncoder.encode("AgroControl:" + u.get("email"), java.nio.charset.StandardCharsets.UTF_8).replace("+", "%20");
        return new Alta(secreto, "otpauth://totp/" + cuenta + "?secret=" + secreto + "&issuer=AgroControl&digits=6&period=30");
    }

    @Transactional
    public void activar(Long usuarioId, String codigo) {
        Map<String, Object> u = jdbc.queryForMap(
                "SELECT id_usuario, totp_secreto, totp_ultimo_paso FROM agrocontrol.usuario WHERE id_usuario = ? FOR UPDATE", usuarioId);
        if (u.get("totp_secreto") == null) throw new IllegalArgumentException("Primero genere el código QR");
        validarYConsumir(u, codigo);
        jdbc.update("UPDATE agrocontrol.usuario SET totp_activo = true WHERE id_usuario = ?", usuarioId);
    }

    @Transactional
    public void desactivar(Long usuarioId, String codigo) {
        Map<String, Object> u = jdbc.queryForMap(
                "SELECT id_usuario, totp_secreto, totp_ultimo_paso, totp_activo FROM agrocontrol.usuario WHERE id_usuario = ? FOR UPDATE", usuarioId);
        if (!Boolean.TRUE.equals(u.get("totp_activo"))) return;
        validarYConsumir(u, codigo);
        jdbc.update("UPDATE agrocontrol.usuario SET totp_activo = false, totp_secreto = NULL, totp_ultimo_paso = NULL WHERE id_usuario = ?", usuarioId);
    }

    @Transactional(readOnly = true)
    public boolean activo(Long usuarioId) {
        return Boolean.TRUE.equals(jdbc.queryForObject("SELECT totp_activo FROM agrocontrol.usuario WHERE id_usuario = ?", Boolean.class, usuarioId));
    }

    private void validarYConsumir(Map<String, Object> u, String codigo) {
        long paso = Totp.verificar((String) u.get("totp_secreto"), codigo, Instant.now().getEpochSecond());
        Object ultimo = u.get("totp_ultimo_paso");
        if (paso < 0 || (ultimo != null && paso <= ((Number) ultimo).longValue())) throw new CodigoInvalidoException();
        jdbc.update("UPDATE agrocontrol.usuario SET totp_ultimo_paso = ? WHERE id_usuario = ?", paso, ((Number) u.get("id_usuario")).longValue());
    }
}

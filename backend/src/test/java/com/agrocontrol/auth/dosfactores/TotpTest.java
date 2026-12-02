package com.agrocontrol.auth.dosfactores;

import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;

class TotpTest {

    // Vector del RFC 6238 (SHA-1): secreto "12345678901234567890", T = 59 → 94287082 (últimos 6: 287082)
    private static final String SECRETO = Totp.base32("12345678901234567890".getBytes(StandardCharsets.US_ASCII));

    @Test
    void coincideConElRfc() {
        assertThat(SECRETO).isEqualTo("GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ");
        assertThat(Totp.codigo(SECRETO, Totp.pasoActual(59))).isEqualTo("287082");
        assertThat(Totp.codigo(SECRETO, Totp.pasoActual(1111111109))).isEqualTo("081804");
    }

    @Test
    void aceptaUnPasoDeDiferenciaYNadaMas() {
        long t = 1_800_000_000L;
        String codigo = Totp.codigo(SECRETO, Totp.pasoActual(t));
        assertThat(Totp.verificar(SECRETO, codigo, t + 30)).isEqualTo(Totp.pasoActual(t));
        assertThat(Totp.verificar(SECRETO, codigo, t + 90)).isEqualTo(-1);
        assertThat(Totp.verificar(SECRETO, "12a456", t)).isEqualTo(-1);
    }
}

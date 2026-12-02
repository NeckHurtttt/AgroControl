package com.agrocontrol.auth.dosfactores;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.security.GeneralSecurityException;
import java.security.SecureRandom;

/** Códigos de 6 dígitos cada 30 s (RFC 6238), compatibles con Google Authenticator, Authy y Microsoft Authenticator. */
public final class Totp {

    private static final String ALFABETO = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

    private Totp() {
    }

    public static String nuevoSecreto() {
        byte[] b = new byte[20];
        new SecureRandom().nextBytes(b);
        return base32(b);
    }

    public static long pasoActual(long epochSegundos) {
        return epochSegundos / 30;
    }

    public static String codigo(String secreto, long paso) {
        try {
            Mac mac = Mac.getInstance("HmacSHA1");
            mac.init(new SecretKeySpec(desdeBase32(secreto), "HmacSHA1"));
            byte[] h = mac.doFinal(ByteBuffer.allocate(8).putLong(paso).array());
            int o = h[h.length - 1] & 0xf;
            int n = ((h[o] & 0x7f) << 24 | (h[o + 1] & 0xff) << 16 | (h[o + 2] & 0xff) << 8 | (h[o + 3] & 0xff)) % 1_000_000;
            return String.format("%06d", n);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Paso que coincide con el código (tolera un paso de reloj atrasado o adelantado), o -1. */
    public static long verificar(String secreto, String codigo, long epochSegundos) {
        if (codigo == null || !codigo.matches("\\d{6}")) return -1;
        long actual = pasoActual(epochSegundos);
        for (long p = actual - 1; p <= actual + 1; p++) {
            if (java.security.MessageDigest.isEqual(codigo(secreto, p).getBytes(), codigo.getBytes())) return p;
        }
        return -1;
    }

    static String base32(byte[] datos) {
        StringBuilder s = new StringBuilder();
        int buffer = 0, bits = 0;
        for (byte b : datos) {
            buffer = (buffer << 8) | (b & 0xff);
            bits += 8;
            while (bits >= 5) { s.append(ALFABETO.charAt((buffer >> (bits - 5)) & 31)); bits -= 5; }
        }
        if (bits > 0) s.append(ALFABETO.charAt((buffer << (5 - bits)) & 31));
        return s.toString();
    }

    static byte[] desdeBase32(String texto) {
        String t = texto.replace("=", "").replace(" ", "").toUpperCase();
        ByteBuffer out = ByteBuffer.allocate(t.length() * 5 / 8);
        int buffer = 0, bits = 0;
        for (char c : t.toCharArray()) {
            int v = ALFABETO.indexOf(c);
            if (v < 0) throw new IllegalArgumentException("Secreto inválido");
            buffer = (buffer << 5) | v;
            bits += 5;
            if (bits >= 8) { out.put((byte) (buffer >> (bits - 8))); bits -= 8; }
        }
        return out.array();
    }
}

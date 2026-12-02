package com.agrocontrol.movil;

import org.junit.jupiter.api.Test;

import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.util.Arrays;

import static org.assertj.core.api.Assertions.assertThat;

// Descifra como lo haría el navegador (RFC 8291) para comprobar que el mensaje llega entero.
class WebPushTest {

    private static byte[] hmac(byte[] k, byte[] d) throws Exception {
        Mac m = Mac.getInstance("HmacSHA256");
        m.init(new SecretKeySpec(k, "HmacSHA256"));
        return m.doFinal(d);
    }

    private static byte[] cat(byte[]... ps) {
        ByteBuffer b = ByteBuffer.allocate(Arrays.stream(ps).mapToInt(p -> p.length).sum());
        for (byte[] p : ps) b.put(p);
        return b.array();
    }

    @Test
    void elNavegadorPuedeDescifrarElAviso() throws Exception {
        KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
        g.initialize(new ECGenParameterSpec("secp256r1"));
        KeyPair ua = g.generateKeyPair();
        byte[] uaPub = WebPush.sinComprimir((ECPublicKey) ua.getPublic());
        byte[] auth = new byte[16];
        new java.security.SecureRandom().nextBytes(auth);

        byte[] cuerpo = WebPush.cifrar("{\"titulo\":\"Hola\"}".getBytes(StandardCharsets.UTF_8), uaPub, auth);

        byte[] sal = Arrays.copyOfRange(cuerpo, 0, 16);
        int largo = cuerpo[20];
        byte[] asPub = Arrays.copyOfRange(cuerpo, 21, 21 + largo);
        byte[] cifrado = Arrays.copyOfRange(cuerpo, 21 + largo, cuerpo.length);
        KeyAgreement ka = KeyAgreement.getInstance("ECDH");
        ka.init(ua.getPrivate());
        ka.doPhase(WebPush.publicaDe(asPub), true);
        byte[] ikm = hmac(hmac(auth, ka.generateSecret()), cat("WebPush: info".getBytes(StandardCharsets.US_ASCII), new byte[]{0}, uaPub, asPub, new byte[]{1}));
        byte[] prk = hmac(sal, ikm);
        byte[] cek = Arrays.copyOf(hmac(prk, cat("Content-Encoding: aes128gcm".getBytes(StandardCharsets.US_ASCII), new byte[]{0, 1})), 16);
        byte[] nonce = Arrays.copyOf(hmac(prk, cat("Content-Encoding: nonce".getBytes(StandardCharsets.US_ASCII), new byte[]{0, 1})), 12);
        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.DECRYPT_MODE, new SecretKeySpec(cek, "AES"), new GCMParameterSpec(128, nonce));
        byte[] plano = c.doFinal(cifrado);

        assertThat(plano[plano.length - 1]).isEqualTo((byte) 2);
        assertThat(new String(plano, 0, plano.length - 1, StandardCharsets.UTF_8)).isEqualTo("{\"titulo\":\"Hola\"}");
        assertThat(ByteBuffer.wrap(cuerpo, 16, 4).getInt()).isEqualTo(4096);
    }

    @Test
    void lasClavesNuevasSirven() throws Exception {
        String[] par = WebPush.nuevasClaves();
        WebPush push = new WebPush(par[0], par[1], "mailto:prueba@example.com");
        assertThat(push.clavePublica()).isEqualTo(par[1]);
        assertThat(java.util.Base64.getUrlDecoder().decode(par[1])).hasSize(65);
    }
}

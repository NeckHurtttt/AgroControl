package com.agrocontrol.movil;

import javax.crypto.Cipher;
import javax.crypto.KeyAgreement;
import javax.crypto.Mac;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import java.math.BigInteger;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.AlgorithmParameters;
import java.security.GeneralSecurityException;
import java.security.KeyFactory;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.SecureRandom;
import java.security.Signature;
import java.security.interfaces.ECPrivateKey;
import java.security.interfaces.ECPublicKey;
import java.security.spec.ECGenParameterSpec;
import java.security.spec.ECParameterSpec;
import java.security.spec.ECPoint;
import java.security.spec.ECPublicKeySpec;
import java.security.spec.PKCS8EncodedKeySpec;
import java.time.Duration;
import java.time.Instant;
import java.util.Arrays;
import java.util.Base64;

/**
 * Web Push sin librerías: VAPID (RFC 8292, JWT ES256) y cifrado aes128gcm (RFC 8291) con la criptografía de Java.
 * Sirve para Chrome/Android (FCM), Firefox y Safari.
 */
public final class WebPush {

    private static final Base64.Encoder B64 = Base64.getUrlEncoder().withoutPadding();
    private static final Base64.Decoder D64 = Base64.getUrlDecoder();
    private static final SecureRandom AZAR = new SecureRandom();
    private static final HttpClient HTTP = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    private static final ECParameterSpec P256;

    static {
        try {
            AlgorithmParameters p = AlgorithmParameters.getInstance("EC");
            p.init(new ECGenParameterSpec("secp256r1"));
            P256 = p.getParameterSpec(ECParameterSpec.class);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    private final ECPrivateKey privada;
    private final byte[] publica; // sin comprimir, 65 bytes
    private final String contacto;

    public WebPush(String privadaPkcs8B64, String publicaB64, String contacto) throws GeneralSecurityException {
        this.privada = (ECPrivateKey) KeyFactory.getInstance("EC").generatePrivate(new PKCS8EncodedKeySpec(D64.decode(privadaPkcs8B64)));
        this.publica = D64.decode(publicaB64);
        publicaDe(publica); // valida
        this.contacto = contacto;
    }

    /** Par nuevo: [privada PKCS8 base64url, pública sin comprimir base64url]. */
    public static String[] nuevasClaves() throws GeneralSecurityException {
        KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
        g.initialize(new ECGenParameterSpec("secp256r1"));
        KeyPair par = g.generateKeyPair();
        return new String[]{B64.encodeToString(par.getPrivate().getEncoded()), B64.encodeToString(sinComprimir((ECPublicKey) par.getPublic()))};
    }

    public String clavePublica() {
        return B64.encodeToString(publica);
    }

    /** Devuelve el código HTTP del servicio push (201 = enviado; 404/410 = suscripción vencida). */
    public int enviar(String endpoint, String p256dh, String auth, String mensajeJson) throws Exception {
        byte[] cuerpo = cifrar(mensajeJson.getBytes(StandardCharsets.UTF_8), D64.decode(p256dh), D64.decode(auth));
        URI uri = URI.create(endpoint);
        HttpRequest req = HttpRequest.newBuilder(uri).timeout(Duration.ofSeconds(15))
                .header("Content-Encoding", "aes128gcm")
                .header("Content-Type", "application/octet-stream")
                .header("TTL", "86400")
                .header("Urgency", "normal")
                .header("Authorization", "vapid t=" + jwt(uri.getScheme() + "://" + uri.getAuthority()) + ", k=" + clavePublica())
                .POST(HttpRequest.BodyPublishers.ofByteArray(cuerpo)).build();
        return HTTP.send(req, HttpResponse.BodyHandlers.discarding()).statusCode();
    }

    private String jwt(String audiencia) throws GeneralSecurityException {
        String cabecera = B64.encodeToString("{\"typ\":\"JWT\",\"alg\":\"ES256\"}".getBytes(StandardCharsets.UTF_8));
        String datos = B64.encodeToString(("{\"aud\":\"" + audiencia + "\",\"exp\":" + Instant.now().plusSeconds(12 * 3600).getEpochSecond()
                + ",\"sub\":\"" + contacto + "\"}").getBytes(StandardCharsets.UTF_8));
        Signature firma = Signature.getInstance("SHA256withECDSAinP1363Format");
        firma.initSign(privada);
        firma.update((cabecera + "." + datos).getBytes(StandardCharsets.US_ASCII));
        return cabecera + "." + datos + "." + B64.encodeToString(firma.sign());
    }

    // RFC 8291: una sola grabación aes128gcm con la clave pública efímera en la cabecera
    static byte[] cifrar(byte[] mensaje, byte[] uaPublica, byte[] authSecret) throws GeneralSecurityException {
        KeyPairGenerator g = KeyPairGenerator.getInstance("EC");
        g.initialize(new ECGenParameterSpec("secp256r1"));
        KeyPair efimera = g.generateKeyPair();
        byte[] asPublica = sinComprimir((ECPublicKey) efimera.getPublic());

        KeyAgreement ka = KeyAgreement.getInstance("ECDH");
        ka.init(efimera.getPrivate());
        ka.doPhase(publicaDe(uaPublica), true);
        byte[] secreto = ka.generateSecret();

        byte[] sal = new byte[16];
        AZAR.nextBytes(sal);
        byte[] prkKey = hmac(authSecret, secreto);
        byte[] ikm = hmac(prkKey, concat("WebPush: info".getBytes(StandardCharsets.US_ASCII), new byte[]{0}, uaPublica, asPublica, new byte[]{1}));
        byte[] prk = hmac(sal, ikm);
        byte[] cek = Arrays.copyOf(hmac(prk, concat("Content-Encoding: aes128gcm".getBytes(StandardCharsets.US_ASCII), new byte[]{0, 1})), 16);
        byte[] nonce = Arrays.copyOf(hmac(prk, concat("Content-Encoding: nonce".getBytes(StandardCharsets.US_ASCII), new byte[]{0, 1})), 12);

        Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
        c.init(Cipher.ENCRYPT_MODE, new SecretKeySpec(cek, "AES"), new GCMParameterSpec(128, nonce));
        byte[] cifrado = c.doFinal(concat(mensaje, new byte[]{2}));
        return concat(sal, ByteBuffer.allocate(4).putInt(4096).array(), new byte[]{(byte) asPublica.length}, asPublica, cifrado);
    }

    private static byte[] hmac(byte[] clave, byte[] datos) throws GeneralSecurityException {
        Mac mac = Mac.getInstance("HmacSHA256");
        mac.init(new SecretKeySpec(clave, "HmacSHA256"));
        return mac.doFinal(datos);
    }

    private static byte[] concat(byte[]... partes) {
        int total = 0;
        for (byte[] p : partes) total += p.length;
        ByteBuffer b = ByteBuffer.allocate(total);
        for (byte[] p : partes) b.put(p);
        return b.array();
    }

    static byte[] sinComprimir(ECPublicKey k) {
        byte[] x = fijo(k.getW().getAffineX()), y = fijo(k.getW().getAffineY());
        return concat(new byte[]{4}, x, y);
    }

    private static byte[] fijo(BigInteger n) {
        byte[] b = n.toByteArray();
        if (b.length == 32) return b;
        byte[] r = new byte[32];
        System.arraycopy(b, Math.max(0, b.length - 32), r, Math.max(0, 32 - b.length), Math.min(32, b.length));
        return r;
    }

    static ECPublicKey publicaDe(byte[] sinComprimir) throws GeneralSecurityException {
        if (sinComprimir.length != 65 || sinComprimir[0] != 4) throw new GeneralSecurityException("Clave pública inválida");
        ECPoint w = new ECPoint(new BigInteger(1, Arrays.copyOfRange(sinComprimir, 1, 33)), new BigInteger(1, Arrays.copyOfRange(sinComprimir, 33, 65)));
        return (ECPublicKey) KeyFactory.getInstance("EC").generatePublic(new ECPublicKeySpec(w, P256));
    }
}

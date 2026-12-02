package com.agrocontrol.shared.domain;

/** Se respondió 429: el cliente debe esperar antes de reintentar. */
public class DemasiadosIntentosException extends RuntimeException {
    public DemasiadosIntentosException(String mensaje) {
        super(mensaje);
    }
}

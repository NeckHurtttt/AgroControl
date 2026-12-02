package com.agrocontrol.operacion;

import com.fasterxml.jackson.annotation.JsonProperty;

import java.math.BigDecimal;

/** Máquina propia con su horómetro y cuándo le toca el próximo mantenimiento preventivo. */
public record Maquina(Long id, String nombre, String tipo, String marca, String modelo, Integer anio,
                      BigDecimal horometro, BigDecimal costoHoraBs, BigDecimal intervaloMantHoras,
                      BigDecimal ultimoMantHoras, boolean activa) {

    @JsonProperty
    public BigDecimal proximoMantenimiento() {
        return ultimoMantHoras.add(intervaloMantHoras);
    }

    /** Horas que faltan para el próximo mantenimiento; negativo = atrasado. */
    @JsonProperty
    public BigDecimal horasParaMantenimiento() {
        return proximoMantenimiento().subtract(horometro);
    }

    /** OK, PRONTO (menos del 10 % del intervalo) o VENCIDO. */
    @JsonProperty
    public String estadoMantenimiento() {
        BigDecimal faltan = horasParaMantenimiento();
        if (faltan.signum() <= 0) return "VENCIDO";
        return faltan.compareTo(intervaloMantHoras.multiply(new BigDecimal("0.10"))) <= 0 ? "PRONTO" : "OK";
    }
    public Long getId() { return id; }
}

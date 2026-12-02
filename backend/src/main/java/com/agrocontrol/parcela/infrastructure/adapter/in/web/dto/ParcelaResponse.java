package com.agrocontrol.parcela.infrastructure.adapter.in.web.dto;

import com.agrocontrol.parcela.domain.EstadoParcela;
import com.agrocontrol.parcela.domain.Parcela;

import java.math.BigDecimal;

public record ParcelaResponse(
        Long id,
        Long predioId,
        String codigo,
        BigDecimal areaHa,
        EstadoParcela estado,
        Long version
) {
    public static ParcelaResponse desde(Parcela parcela) {
        return new ParcelaResponse(
                parcela.getId(),
                parcela.getPredioId(),
                parcela.getCodigo(),
                parcela.getAreaHa(),
                parcela.getEstado(),
                parcela.getVersion()
        );
    }
}

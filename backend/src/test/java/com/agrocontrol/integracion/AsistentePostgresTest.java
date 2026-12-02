package com.agrocontrol.integracion;

import com.agrocontrol.asistente.AsistenteService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest(properties = {"ANTHROPIC_API_KEY=", "agrocontrol.avisos.activos=false"})
@Testcontainers(disabledWithoutDocker = true)
class AsistentePostgresTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired private AsistenteService asistente;
    @Autowired private ObjectMapper json;

    @Test
    void sinClaveQuedaApagadoPeroElContextoSeArma() throws Exception {
        assertThat(asistente.disponible()).isFalse();
        var datos = json.readTree(asistente.contexto());
        assertThat(datos.get("campanas").isArray()).isTrue();
        assertThat(datos.get("insumos").size()).isGreaterThan(0);
        assertThat(datos.get("tipoCambioBsPorUsd").asDouble()).isPositive();
        assertThatThrownBy(() -> asistente.preguntar("¿Cuánto gasté?", "{}", 1L)).isInstanceOf(IllegalStateException.class);
    }
}

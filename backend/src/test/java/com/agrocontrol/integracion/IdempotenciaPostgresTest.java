package com.agrocontrol.integracion;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.RequestPostProcessor;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest(properties = "agrocontrol.avisos.activos=false")
@AutoConfigureMockMvc
@Testcontainers(disabledWithoutDocker = true)
class IdempotenciaPostgresTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired private MockMvc mvc;
    @Autowired private JdbcTemplate jdbc;

    private RequestPostProcessor admin() {
        Long id = jdbc.queryForObject("""
                SELECT u.id_usuario FROM agrocontrol.usuario u JOIN agrocontrol.rol r USING (id_rol)
                WHERE r.nombre = 'ADMINISTRADOR' ORDER BY 1 LIMIT 1""", Long.class);
        return jwt().jwt(j -> j.subject(String.valueOf(id)).claim("emp", 1).claim("rol", "ADMINISTRADOR").claim("ver", 0))
                .authorities(new SimpleGrantedAuthority("ROLE_ADMINISTRADOR"));
    }

    @Test
    void elMismoEnvioDosVecesSeGuardaUnaSola() throws Exception {
        String cuerpo = "{\"proveedor\":\"Agro SRL\",\"concepto\":\"Prueba sin señal\",\"montoBs\":100,\"vence\":\"2026-12-31\"}";
        var envio = post("/api/finanzas/cuentas").with(admin()).contentType(MediaType.APPLICATION_JSON).content(cuerpo)
                .header("Idempotency-Key", "celular-1234-abcd");
        mvc.perform(envio).andExpect(status().isCreated());
        mvc.perform(envio).andExpect(status().isCreated()).andExpect(header().string("Idempotent-Replayed", "true"));
        assertThat(jdbc.queryForObject("SELECT count(*) FROM agrocontrol.cuenta_por_pagar WHERE concepto = 'Prueba sin señal'", Integer.class))
                .isEqualTo(1);

        // La misma clave para otra operación se rechaza
        mvc.perform(post("/api/finanzas/ventas").with(admin()).contentType(MediaType.APPLICATION_JSON).content("{}")
                .header("Idempotency-Key", "celular-1234-abcd")).andExpect(status().is(422));
    }
}

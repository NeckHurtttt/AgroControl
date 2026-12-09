package com.agrocontrol.integracion;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import com.agrocontrol.empresa.infrastructure.RegistroEmpresaService;
import com.agrocontrol.movil.NovedadesController;

@SpringBootTest
@Testcontainers(disabledWithoutDocker = true)
class NovedadesPostgresTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired private NovedadesController novedades;
    @Autowired private RegistroEmpresaService registro;
    @Autowired private JdbcTemplate jdbc;

    private static void comoEmpresa(long emp) {
        Jwt jwt = Jwt.withTokenValue("t").header("alg", "HS256").subject("1").claim("emp", emp).build();
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(jwt));
    }

    private void auditar(Long usuario, String entidad, long idEntidad, String accion) {
        jdbc.update("INSERT INTO agrocontrol.auditoria (id_usuario, entidad, id_entidad, accion, fecha) VALUES (?, ?, ?, ?, now())",
                usuario, entidad, idEntidad, accion);
    }

    @AfterEach
    void limpiar() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void traeQuienHizoElCambioYSoloDeSuEmpresa() throws Exception {
        RegistroEmpresaService.Resultado a = registro.registrar("Viva A", "Tito", "tito@vivaa.bo", "clave-segura-1");
        RegistroEmpresaService.Resultado b = registro.registrar("Viva B", "Bea", "bea@vivab.bo", "clave-segura-1");

        comoEmpresa(a.empresaId());
        long inicio = novedades.novedades(null, 0).ultimo();
        auditar(a.usuarioId(), "PREDIO", 4, "CREAR");
        auditar(a.usuarioId(), "USUARIO", a.usuarioId(), "CAMBIAR_PASSWORD"); // no se expone

        NovedadesController.Respuesta r = novedades.novedades(inicio, 5);
        assertThat(r.cambios()).singleElement().satisfies(n -> {
            assertThat(n.entidad()).isEqualTo("PREDIO");
            assertThat(n.accion()).isEqualTo("CREAR");
            assertThat(n.usuario()).isEqualTo("Tito");
            assertThat(n.usuarioId()).isEqualTo(a.usuarioId());
        });
        assertThat(r.ultimo()).isEqualTo(r.cambios().get(0).id());

        // La otra empresa no ve el cambio de la primera
        comoEmpresa(b.empresaId());
        assertThat(novedades.novedades(inicio, 0).cambios()).isEmpty();
    }

    @Test
    void sinCambiosEsperaYDevuelveElMismoPunto() throws Exception {
        comoEmpresa(1L);
        long inicio = novedades.novedades(null, 0).ultimo();
        long t0 = System.currentTimeMillis();
        NovedadesController.Respuesta r = novedades.novedades(inicio, 2);
        assertThat(System.currentTimeMillis() - t0).isGreaterThanOrEqualTo(900);
        assertThat(r.cambios()).isEmpty();
        assertThat(r.ultimo()).isEqualTo(inicio);
    }
}

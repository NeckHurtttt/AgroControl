package com.agrocontrol.integracion;

import com.agrocontrol.empresa.infrastructure.RegistroEmpresaService;
import com.agrocontrol.mapa.MapaService;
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

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@Testcontainers(disabledWithoutDocker = true)
class MapaPostgresTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired private MapaService mapa;
    @Autowired private RegistroEmpresaService registro;
    @Autowired private JdbcTemplate jdbc;

    private static void comoEmpresa(long emp) {
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(
                Jwt.withTokenValue("t").header("alg", "HS256").subject("1").claim("emp", emp).build()));
    }

    @AfterEach
    void limpiar() {
        SecurityContextHolder.clearContext();
    }

    // Un cuadrado de ~1 km de lado cerca de Montero
    private static final List<List<Double>> CUADRADO = List.of(
            List.of(-17.330, -63.250), List.of(-17.330, -63.2406), List.of(-17.339, -63.2406), List.of(-17.339, -63.250));

    @Test
    void elContornoDaCentroYAreaYLasPlagasSoloSeVenConDosEmpresas() {
        assertThat(MapaService.hectareas(CUADRADO)).isBetween(98.0, 102.0);

        Long parcela = jdbc.queryForObject("SELECT min(id_parcela) FROM agrocontrol.parcela", Long.class);
        var p = mapa.ubicar(parcela, CUADRADO, true);
        assertThat(p.latitud().doubleValue()).isCloseTo(-17.3345, org.assertj.core.data.Offset.offset(0.001));
        assertThat(p.areaHa().doubleValue()).isBetween(98.0, 102.0);

        // Plaga en la empresa 1
        Long usuario = jdbc.queryForObject("SELECT min(id_usuario) FROM agrocontrol.usuario", Long.class);
        jdbc.update("INSERT INTO agrocontrol.incidencia (id_parcela, descripcion, id_usuario, tipo, gravedad) VALUES (?, 'Chinche', ?, 'PLAGA', 'ALTA')",
                parcela, usuario);
        comoEmpresa(1);
        assertThat(mapa.mapa().plagasZona()).isEmpty(); // una sola empresa: no se muestra

        // Otra empresa reporta en la misma zona
        var otra = registro.registrar("Vecino", "Luis", "luis@vecino.bo", "clave-segura-1");
        comoEmpresa(otra.empresaId());
        jdbc.update("INSERT INTO agrocontrol.predio (nombre) VALUES ('Lote vecino')");
        Long predio = jdbc.queryForObject("SELECT id_predio FROM agrocontrol.predio", Long.class);
        Long suya = jdbc.queryForObject("INSERT INTO agrocontrol.parcela (id_predio, codigo, latitud, longitud) VALUES (?, 'V-1', -17.33, -63.24) RETURNING id_parcela",
                Long.class, predio);
        jdbc.update("INSERT INTO agrocontrol.incidencia (id_parcela, descripcion, id_usuario, tipo, gravedad) VALUES (?, 'Chinche', ?, 'PLAGA', 'MEDIA')",
                suya, otra.usuarioId());
        var zonas = mapa.mapa().plagasZona();
        assertThat(zonas).singleElement().satisfies(z -> {
            assertThat(z.reportes()).isEqualTo(2);
            assertThat(z.empresas()).isEqualTo(2);
        });
        // Y la otra empresa no ve las parcelas ni incidencias ajenas
        assertThat(mapa.mapa().parcelas()).extracting(MapaService.ParcelaGeo::codigo).containsExactly("V-1");
    }
}

package com.agrocontrol.integracion;

import com.agrocontrol.empresa.infrastructure.RegistroEmpresaService;
import com.agrocontrol.insumo.domain.InsumoRepository;
import com.agrocontrol.shared.domain.ConflictoException;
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

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@Testcontainers(disabledWithoutDocker = true)
class MultiempresaPostgresTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired private RegistroEmpresaService registro;
    @Autowired private InsumoRepository insumos;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private com.agrocontrol.auth.application.AuthService auth;

    private static void comoEmpresa(Object emp) {
        Jwt.Builder b = Jwt.withTokenValue("t").header("alg", "HS256").subject("1");
        if (emp != null) b.claim("emp", emp);
        SecurityContextHolder.getContext().setAuthentication(new JwtAuthenticationToken(b.build()));
    }

    private int contar(String tabla) {
        return jdbc.queryForObject("SELECT count(*) FROM agrocontrol." + tabla, Integer.class);
    }

    @AfterEach
    void limpiar() {
        SecurityContextHolder.clearContext();
    }

    @Test
    void cadaEmpresaVeSoloLoSuyo() {
        int insumosDemo = contar("insumo");
        RegistroEmpresaService.Resultado nueva = registro.registrar("Estancia Nueva", "Ana", "Ana@Nueva.bo", "clave-segura-1");

        comoEmpresa(nueva.empresaId());
        assertThat(contar("insumo")).isEqualTo(23);            // solo su catálogo inicial
        assertThat(insumos.listarTodos()).hasSize(23);          // también por JPA
        assertThat(contar("parcela")).isZero();
        assertThat(contar("cultivo")).isEqualTo(8);
        assertThat(contar("usuario")).isEqualTo(1);
        assertThat(contar("empresa")).isEqualTo(1);
        jdbc.update("INSERT INTO agrocontrol.predio (nombre) VALUES ('Lote propio')");
        // No puede escribir filas a nombre de otra empresa
        assertThatThrownBy(() -> jdbc.update("UPDATE agrocontrol.predio SET id_empresa = 1")).isInstanceOf(Exception.class);

        comoEmpresa(1L);
        assertThat(contar("insumo")).isEqualTo(insumosDemo);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM agrocontrol.predio WHERE nombre = 'Lote propio'", Integer.class)).isZero();
        assertThat(jdbc.update("DELETE FROM agrocontrol.cultivo WHERE id_empresa = ?", nueva.empresaId())).isZero();
    }

    @Test
    void noSePuedeApuntarADatosDeOtraEmpresa() {
        RegistroEmpresaService.Resultado otra = registro.registrar("Ajena", "Eva", "eva@ajena.bo", "clave-segura-1");
        Long campanaDeLaUno = jdbc.queryForObject("SELECT min(id_campana) FROM agrocontrol.campana", Long.class);
        comoEmpresa(otra.empresaId());
        Long trabajador = jdbc.queryForObject(
                "INSERT INTO agrocontrol.trabajador (nombre, tarifa_dia_bs) VALUES ('Eva', 100) RETURNING id_trabajador", Long.class);
        String sql = "INSERT INTO agrocontrol.jornal (id_trabajador, id_campana, dias, monto_bs, id_usuario) VALUES (?, ?, 1, 100, ?)";
        assertThatThrownBy(() -> jdbc.update(sql, trabajador, campanaDeLaUno, otra.usuarioId()))
                .isInstanceOf(org.springframework.dao.DataIntegrityViolationException.class);
        // Sin campaña sí se puede
        jdbc.update(sql, trabajador, null, otra.usuarioId());
    }

    @Test
    void unTokenSinEmpresaNoVeNada() {
        comoEmpresa(null);
        assertThat(contar("insumo")).isZero();
        assertThat(contar("usuario")).isZero();
    }

    @Test
    void elCorreoNoSeRepiteEntreEmpresas() {
        assertThatThrownBy(() -> registro.registrar("Otra", "X", "sergio@agrocontrol.com", "clave-segura-1"))
                .isInstanceOf(ConflictoException.class);
    }

    @Test
    void usoYComentariosQuedanEnSuEmpresa() {
        RegistroEmpresaService.Resultado a = registro.registrar("Uso A", "Ada", "ada@usoa.bo", "clave-segura-1");
        RegistroEmpresaService.Resultado b = registro.registrar("Uso B", "Bea", "bea@usob.bo", "clave-segura-1");
        comoEmpresa(a.empresaId());
        String visita = "INSERT INTO agrocontrol.uso_pantalla (id_usuario, seccion) VALUES (?, 'mapa') "
                + "ON CONFLICT (id_empresa, id_usuario, seccion, dia) DO UPDATE SET visitas = uso_pantalla.visitas + 1";
        jdbc.update(visita, a.usuarioId());
        jdbc.update(visita, a.usuarioId());
        jdbc.update("INSERT INTO agrocontrol.comentario (id_usuario, tipo, texto) VALUES (?, 'IDEA', 'Precio del grano')", a.usuarioId());
        assertThat(jdbc.queryForObject("SELECT visitas FROM agrocontrol.uso_pantalla", Integer.class)).isEqualTo(2);

        comoEmpresa(b.empresaId());
        assertThat(contar("uso_pantalla")).isZero();
        assertThat(contar("comentario")).isZero();
        assertThatThrownBy(() -> jdbc.update("INSERT INTO agrocontrol.comentario (id_empresa, tipo, texto) VALUES (?, 'IDEA', 'x')", a.empresaId()))
                .isInstanceOf(org.springframework.dao.DataAccessException.class);
    }

    @Test
    void laVisitaSoloEntraConUnSupervisorActivo() {
        assertThat(auth.sesionDeVisita("supervisor@agrocontrol.com")).isPresent();
        assertThat(auth.sesionDeVisita("sergio@agrocontrol.com")).isEmpty();   // administrador: no
        assertThat(auth.sesionDeVisita("nadie@agrocontrol.com")).isEmpty();
    }
}

package com.agrocontrol.integracion;

import com.agrocontrol.origen.OrigenService;
import com.agrocontrol.shared.domain.RecursoNoEncontradoException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@Testcontainers(disabledWithoutDocker = true)
class OrigenPostgresTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired private OrigenService origen;
    @Autowired private JdbcTemplate jdbc;

    @Test
    void emitirQrVerloSinCuentaYDetectarCambios() {
        Long usuario = jdbc.queryForObject("SELECT min(id_usuario) FROM agrocontrol.usuario", Long.class);
        Long soya = jdbc.queryForObject("""
                SELECT c.id_campana FROM agrocontrol.campana c JOIN agrocontrol.cultivo cu USING (id_cultivo)
                WHERE cu.nombre = 'Soya' AND c.fecha_inicio = DATE '2026-01-10'""", Long.class);

        // No puede salir más grano del que se cosechó (135 t)
        assertThatThrownBy(() -> origen.emitir(soya, new BigDecimal("500"), null, true, true, usuario))
                .isInstanceOf(IllegalArgumentException.class);

        var lote = origen.emitir(soya, new BigDecimal("30"), "Gravetal", true, false, usuario);
        assertThat(lote.codigo()).matches("SWT-\\d{2}-\\d{4}");
        assertThat(lote.token()).matches("[A-Za-z0-9_-]{24}");
        assertThat(lote.intacto()).isTrue();

        var pub = origen.publico(lote.token());
        assertThat(pub.contenido().cultivo()).isEqualTo("Soya");
        assertThat(pub.contenido().latitud()).as("ubicación oculta").isNull();
        assertThat(pub.contenido().cosechadoT()).isEqualByComparingTo("135");
        assertThat(pub.contenido().aplicaciones()).anySatisfy(a -> {
            assertThat(a.producto()).startsWith("Glifosato");
            assertThat(a.carenciaDias()).isEqualTo(7);
            assertThat(a.carenciaOk()).isTrue();
        });
        // El diésel no es una aplicación al cultivo
        assertThat(pub.contenido().aplicaciones()).noneMatch(a -> a.producto().contains("Diésel"));
        assertThat(pub.resumen().carenciaCumplida()).isTrue();
        assertThat(pub.verificacion().intacto()).isTrue();
        assertThat(pub.verificacion().visitas()).isEqualTo(1);
        assertThat(origen.publico(lote.token()).verificacion().visitas()).isEqualTo(2);

        // Si alguien cambia la cosecha después de emitir, la página lo avisa
        jdbc.update("UPDATE agrocontrol.cosecha SET humedad_pct = 18 WHERE id_campana = ?", soya);
        assertThat(origen.publico(lote.token()).verificacion().intacto()).isFalse();

        // Carencia larga → la aplicación queda fuera de regla
        Long glifo = jdbc.queryForObject("SELECT id_insumo FROM agrocontrol.insumo WHERE nombre LIKE 'Glifosato%' LIMIT 1", Long.class);
        origen.fijarCarencia(glifo, "Glifosato", 200);
        assertThat(origen.publico(lote.token()).resumen().carenciaCumplida()).isFalse();

        origen.cambiarActivo(lote.id(), false);
        assertThatThrownBy(() -> origen.publico(lote.token())).isInstanceOf(RecursoNoEncontradoException.class);
        assertThatThrownBy(() -> origen.publico("../../etc")).isInstanceOf(RecursoNoEncontradoException.class);
    }
}

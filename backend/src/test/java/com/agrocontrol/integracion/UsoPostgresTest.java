package com.agrocontrol.integracion;

import com.agrocontrol.uso.UsoService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.testcontainers.service.connection.ServiceConnection;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@Testcontainers(disabledWithoutDocker = true)
class UsoPostgresTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired private UsoService uso;
    @Autowired private JdbcTemplate jdbc;

    @Test
    void importaInsumosYParcelasConErroresPorFila() {
        Long usuario = jdbc.queryForObject("SELECT min(id_usuario) FROM agrocontrol.usuario", Long.class);
        var r = uso.importarInsumos(List.of(
                new UsoService.FilaInsumo("Cletodim 24%", "L", "Herbicida", new BigDecimal("40"), new BigDecimal("10"), new BigDecimal("95"), null, null),
                new UsoService.FilaInsumo("Urea 46%", "kg", "Fertilizante", new BigDecimal("500"), null, new BigDecimal("4.9"), null, null),
                new UsoService.FilaInsumo("", "L", null, null, null, null, null, null),
                new UsoService.FilaInsumo("cletodim 24%", "L", null, null, null, null, null, null)), usuario);
        assertThat(r.creados()).isEqualTo(1);
        assertThat(r.actualizados()).isEqualTo(1);
        assertThat(r.errores()).hasSize(2).first().asString().startsWith("Fila 4");
        assertThat(jdbc.queryForObject("SELECT categoria FROM agrocontrol.insumo WHERE nombre = 'Cletodim 24%'", String.class)).isEqualTo("AGROQUIMICO");
        assertThat(jdbc.queryForObject("""
                SELECT i.stock_actual = (SELECT sum(CASE tipo WHEN 'ENTRADA' THEN cantidad ELSE -cantidad END)
                                         FROM agrocontrol.movimiento_insumo m WHERE m.id_insumo = i.id_insumo)
                FROM agrocontrol.insumo i WHERE nombre = 'Urea 46%'""", Boolean.class)).isTrue();

        var p = uso.importarParcelas(List.of(new UsoService.FilaParcela("Estancia Nueva", "Pailón", "L-1", new BigDecimal("120")),
                new UsoService.FilaParcela("Estancia Nueva", null, "L-2", null),
                new UsoService.FilaParcela("Estancia Nueva", null, "l-1", new BigDecimal("125"))));
        assertThat(p.creados()).isEqualTo(2);
        assertThat(p.actualizados()).isEqualTo(1);

        var progreso = uso.progreso();
        assertThat(progreso.parcelas()).isGreaterThanOrEqualTo(2);
        var resumen = uso.resumenSemanal(LocalDate.now());
        assertThat(resumen.texto()).contains("Lo que se hizo").contains("Atención");
    }
}

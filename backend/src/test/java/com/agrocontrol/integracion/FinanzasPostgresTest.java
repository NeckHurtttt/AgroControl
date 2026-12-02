package com.agrocontrol.integracion;

import com.agrocontrol.almacen.AlmacenService;
import com.agrocontrol.costo.application.CostoCampanaService;
import com.agrocontrol.finanzas.FinanzasService;
import com.agrocontrol.insumo.domain.DocumentoCompra;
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

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@Testcontainers(disabledWithoutDocker = true)
class FinanzasPostgresTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired private FinanzasService finanzas;
    @Autowired private AlmacenService almacenes;
    @Autowired private CostoCampanaService costos;
    @Autowired private JdbcTemplate jdbc;

    @Test
    void compraACreditoVentasYLibro() {
        Long usuario = jdbc.queryForObject("SELECT min(id_usuario) FROM agrocontrol.usuario", Long.class);
        Long urea = jdbc.queryForObject("SELECT id_insumo FROM agrocontrol.insumo WHERE nombre = 'Urea 46%'", Long.class);
        Long soya = jdbc.queryForObject("""
                SELECT c.id_campana FROM agrocontrol.campana c JOIN agrocontrol.cultivo cu USING (id_cultivo)
                WHERE cu.nombre = 'Soya' AND c.fecha_inicio = DATE '2026-01-10'""", Long.class);

        assertThat(finanzas.tipoCambio().bsPorUsd()).isEqualByComparingTo("6.96");
        assertThat(finanzas.fijarTipoCambio(new BigDecimal("9.50")).bsPorUsd()).isEqualByComparingTo("9.50");

        almacenes.comprar(urea, new BigDecimal("1000"), "Compra", new DocumentoCompra("Agripac", "F-55", new BigDecimal("5")),
                usuario, null, null, null, LocalDate.now().minusDays(1));
        assertThat(finanzas.cuentas(true)).singleElement().satisfies(c -> {
            assertThat(c.montoBs()).isEqualByComparingTo("5000");
            assertThat(c.vencida()).isTrue();
        });
        assertThat(finanzas.porPagar().vencidoBs()).isEqualByComparingTo("5000");
        Long cuenta = finanzas.cuentas(true).get(0).id();
        assertThat(finanzas.pagarCuenta(cuenta, new BigDecimal("2000")).saldoBs()).isEqualByComparingTo("3000");
        assertThatThrownBy(() -> finanzas.pagarCuenta(cuenta, new BigDecimal("3001"))).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> almacenes.comprar(urea, BigDecimal.ONE, "Compra", new DocumentoCompra("X", null), usuario,
                null, null, null, LocalDate.now())).isInstanceOf(IllegalArgumentException.class);

        // Ventas reales reemplazan al ingreso estimado (135 t × 2.800 = 378.000)
        finanzas.registrarVenta(soya, "Gravetal", LocalDate.of(2026, 5, 20), new BigDecimal("100"), new BigDecimal("2900"),
                new BigDecimal("5000"), "C-1", usuario);
        finanzas.registrarVenta(soya, "ADM SAO", LocalDate.of(2026, 5, 25), new BigDecimal("35"), new BigDecimal("2850"),
                BigDecimal.ZERO, null, usuario);
        var c = costos.calcular(soya);
        assertThat(c.ingresoDeVentas()).isTrue();
        assertThat(c.ingresoBs()).isEqualByComparingTo("384750"); // 290.000 − 5.000 + 99.750

        assertThat(finanzas.comparativo()).anySatisfy(f -> assertThat(f.campanaId()).isEqualTo(soya));
        assertThat(finanzas.libro(LocalDate.of(2026, 1, 1), LocalDate.now()))
                .anySatisfy(a -> assertThat(a.concepto()).contains("Arriendo"))
                .anySatisfy(a -> assertThat(a.tipo()).isEqualTo("Compra"));
    }
}

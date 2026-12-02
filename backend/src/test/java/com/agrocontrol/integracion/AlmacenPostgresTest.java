package com.agrocontrol.integracion;

import com.agrocontrol.almacen.AlmacenService;
import com.agrocontrol.almacen.RecetaService;
import com.agrocontrol.insumo.domain.DocumentoCompra;
import com.agrocontrol.shared.domain.ConflictoException;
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
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@Testcontainers(disabledWithoutDocker = true)
class AlmacenPostgresTest {

    @Container
    @ServiceConnection
    static PostgreSQLContainer<?> postgres = new PostgreSQLContainer<>("postgres:17");

    @Autowired private AlmacenService almacenes;
    @Autowired private RecetaService recetas;
    @Autowired private JdbcTemplate jdbc;

    private Long insumo(String nombre) {
        return jdbc.queryForObject("SELECT id_insumo FROM agrocontrol.insumo WHERE nombre = ?", Long.class, nombre);
    }

    private BigDecimal stock(Long insumo) {
        return jdbc.queryForObject("SELECT stock_actual FROM agrocontrol.insumo WHERE id_insumo = ?", BigDecimal.class, insumo);
    }

    @Test
    void comprarEnElTanqueYTraspasarNoCambiaElStockTotal() {
        Long usuario = jdbc.queryForObject("SELECT min(id_usuario) FROM agrocontrol.usuario", Long.class);
        Long diesel = insumo("Diésel");
        Long principal = almacenes.listar().get(0).id();
        Long tanque = almacenes.crear("Tanque 5000 L", "TANQUE").id();
        BigDecimal antes = stock(diesel);

        almacenes.comprar(diesel, new BigDecimal("2000"), "Compra", new DocumentoCompra("YPFB", "F-9", new BigDecimal("9.80")),
                usuario, tanque, "L-77", LocalDate.now().plusDays(20));
        assertThat(stock(diesel)).isEqualByComparingTo(antes.add(new BigDecimal("2000")));
        assertThat(almacenes.stock()).anySatisfy(s -> {
            assertThat(s.almacenId()).isEqualTo(tanque);
            assertThat(s.cantidad()).isEqualByComparingTo("2000");
        });
        assertThat(almacenes.lotesPorVencer(60)).anySatisfy(l -> assertThat(l.codigo()).isEqualTo("L-77"));

        almacenes.traspasar(diesel, tanque, principal, new BigDecimal("500"), usuario);
        assertThat(stock(diesel)).isEqualByComparingTo(antes.add(new BigDecimal("2000")));
        assertThatThrownBy(() -> almacenes.traspasar(diesel, tanque, principal, new BigDecimal("1600"), usuario))
                .isInstanceOf(ConflictoException.class);
    }

    @Test
    void lasSalidasGastanPrimeroElLoteQueVenceAntes() {
        Long usuario = jdbc.queryForObject("SELECT min(id_usuario) FROM agrocontrol.usuario", Long.class);
        Long diesel = insumo("Diésel");
        Long galpon = almacenes.crear("Galpón lotes", "GALPON").id();
        DocumentoCompra doc = new DocumentoCompra("YPFB", null, new BigDecimal("9.80"));
        almacenes.comprar(diesel, new BigDecimal("100"), "Compra", doc, usuario, galpon, "VIEJO", LocalDate.now().plusDays(5));
        almacenes.comprar(diesel, new BigDecimal("100"), "Compra", doc, usuario, galpon, "NUEVO", LocalDate.now().plusDays(25));
        Long principal = almacenes.listar().get(0).id();

        almacenes.traspasar(diesel, galpon, principal, new BigDecimal("60"), usuario);
        assertThat(almacenes.lotesPorVencer(60)).filteredOn(l -> galpon.equals(l.almacenId()))
                .extracting(AlmacenService.Lote::codigo, l -> l.cantidad().stripTrailingZeros().toPlainString())
                .containsExactly(org.assertj.core.groups.Tuple.tuple("VIEJO", "40"), org.assertj.core.groups.Tuple.tuple("NUEVO", "100"));

        almacenes.traspasar(diesel, galpon, principal, new BigDecimal("40"), usuario);
        assertThat(almacenes.lotesPorVencer(60)).filteredOn(l -> galpon.equals(l.almacenId()))
                .extracting(AlmacenService.Lote::codigo).containsExactly("NUEVO");
    }

    @Test
    void laOrdenAplicaLaRecetaUnaSolaVezYSeFirma() {
        Long usuario = jdbc.queryForObject("SELECT min(id_usuario) FROM agrocontrol.usuario", Long.class);
        Long glifo = insumo("Glifosato 48%");
        Long labor = jdbc.queryForObject("""
                SELECT l.id_labor FROM agrocontrol.labor l JOIN agrocontrol.campana c USING (id_campana)
                WHERE c.estado <> 'FINALIZADA' AND l.estado <> 'CANCELADA' ORDER BY l.id_labor LIMIT 1""", Long.class);
        jdbc.update("UPDATE agrocontrol.insumo SET stock_actual = stock_actual + 100 WHERE id_insumo = ?", glifo);
        jdbc.update("""
                INSERT INTO agrocontrol.movimiento_insumo (id_insumo, tipo, cantidad, motivo, id_usuario, origen)
                VALUES (?, 'ENTRADA', 100, 'Prueba', ?, 'AJUSTE')""", glifo, usuario);
        BigDecimal antes = stock(glifo);

        RecetaService.Receta barbecho = recetas.guardar(null, "Barbecho químico", "FUMIGACION", null, null, true,
                Map.of(glifo, new BigDecimal("2.5")));
        RecetaService.Orden o = recetas.guardarOrden(labor, barbecho.id(), new BigDecimal("10"), "Viento menor a 15 km/h");
        assertThat(o.lineas().get(0).cantidad()).isEqualByComparingTo("25");

        recetas.aplicarReceta(labor, usuario);
        assertThat(stock(glifo)).isEqualByComparingTo(antes.subtract(new BigDecimal("25")));
        assertThatThrownBy(() -> recetas.aplicarReceta(labor, usuario)).isInstanceOf(ConflictoException.class);

        RecetaService.Orden firmada = recetas.firmar(labor, "data:image/png;base64,iVBORw0KGgo=", "Pedro", usuario);
        assertThat(firmada.firmada()).isTrue();
        assertThat(firmada.cerradaEn()).isNotNull();
        assertThatThrownBy(() -> recetas.firmar(labor, "data:image/png;base64,iVBORw0KGgo=", "Otro", usuario))
                .isInstanceOf(ConflictoException.class);
    }
}

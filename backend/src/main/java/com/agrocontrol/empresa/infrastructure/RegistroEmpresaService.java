package com.agrocontrol.empresa.infrastructure;

import com.agrocontrol.shared.domain.ConflictoException;
import com.agrocontrol.usuario.domain.CodificadorPassword;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

/**
 * Alta de una empresa nueva desde la web, sin intervención: crea la empresa con 30 días de prueba,
 * su administrador y un catálogo inicial de cultivos e insumos comunes en Santa Cruz (sin stock).
 * Corre sin usuario logueado (como dueño de la base), por eso fija app.empresa a mano dentro de la transacción.
 */
@Service
public class RegistroEmpresaService {

    public static final int DIAS_PRUEBA = 30;

    private final JdbcTemplate jdbc;
    private final CodificadorPassword codificador;

    public RegistroEmpresaService(JdbcTemplate jdbc, CodificadorPassword codificador) {
        this.jdbc = jdbc;
        this.codificador = codificador;
    }

    public record Resultado(long empresaId, long usuarioId, String email) {
    }

    @Transactional
    public Resultado registrar(String empresa, String nombre, String email, String password) {
        // Alta de una empresa nueva: aunque llegue con el token de otra empresa, corre como dueño de la base
        jdbc.execute("RESET ROLE");
        String correo = email.trim().toLowerCase(Locale.ROOT);
        Integer usado = jdbc.queryForObject("SELECT count(*) FROM agrocontrol.usuario WHERE lower(email) = ?",
                Integer.class, correo);
        if (usado != null && usado > 0) {
            throw new ConflictoException("Ya existe una cuenta con ese correo. Inicie sesión o use otro.");
        }
        Long empresaId = jdbc.queryForObject("""
                INSERT INTO agrocontrol.empresa (nombre, prueba_hasta)
                VALUES (?, current_date + ?) RETURNING id_empresa""", Long.class, empresa.trim(), DIAS_PRUEBA);
        // Desde aquí todo lo que se inserte toma esta empresa (DEFAULT empresa_actual())
        jdbc.queryForObject("SELECT set_config('app.empresa', ?, true)", String.class, String.valueOf(empresaId));

        Long usuarioId = jdbc.queryForObject("""
                INSERT INTO agrocontrol.usuario (nombre, email, password_hash, id_rol)
                VALUES (?, ?, ?, (SELECT id_rol FROM agrocontrol.rol WHERE nombre = 'ADMINISTRADOR'))
                RETURNING id_usuario""", Long.class, nombre.trim(), correo, codificador.codificar(password));

        jdbc.update("INSERT INTO agrocontrol.tipo_cambio (fecha, bs_por_usd) VALUES (current_date, 6.96)");
        jdbc.update("INSERT INTO agrocontrol.almacen (nombre, tipo, principal) VALUES ('Almacén principal', 'GALPON', true)");
        jdbc.update("""
                INSERT INTO agrocontrol.cultivo (nombre, ciclo_dias, humedad_estandar_pct) VALUES
                    ('Soya', 120, 13), ('Maíz', 140, 14), ('Sorgo', 110, 14), ('Trigo', 110, 13),
                    ('Girasol', 120, 11), ('Chía', 100, 10), ('Arroz', 120, 13), ('Frijol', 90, 14)""");
        jdbc.update("""
                INSERT INTO agrocontrol.insumo (nombre, unidad_medida, categoria, stock_minimo) VALUES
                    ('Semilla de soya certificada', 'kg', 'SEMILLA', 0),
                    ('Semilla de maíz híbrido', 'bolsa', 'SEMILLA', 0),
                    ('Semilla de sorgo', 'kg', 'SEMILLA', 0),
                    ('Urea 46%', 'kg', 'FERTILIZANTE', 0),
                    ('Fosfato diamónico (18-46-0)', 'kg', 'FERTILIZANTE', 0),
                    ('Cloruro de potasio', 'kg', 'FERTILIZANTE', 0),
                    ('Glifosato 48%', 'L', 'AGROQUIMICO', 0),
                    ('2,4-D amina', 'L', 'AGROQUIMICO', 0),
                    ('Atrazina 90%', 'kg', 'AGROQUIMICO', 0),
                    ('Clorpirifós 48%', 'L', 'AGROQUIMICO', 0),
                    ('Fungicida (azoxistrobina + ciproconazol)', 'L', 'AGROQUIMICO', 0),
                    ('Insecticida (lambdacialotrina)', 'L', 'AGROQUIMICO', 0),
                    ('Coadyuvante / aceite agrícola', 'L', 'AGROQUIMICO', 0),
                    ('Inoculante para soya', 'dosis', 'OTRO', 0),
                    ('Diésel', 'L', 'COMBUSTIBLE', 0),
                    ('Gasolina especial', 'L', 'COMBUSTIBLE', 0),
                    ('Aceite de motor 15W-40', 'L', 'LUBRICANTE', 0),
                    ('Aceite hidráulico', 'L', 'LUBRICANTE', 0),
                    ('Grasa multipropósito', 'kg', 'LUBRICANTE', 0),
                    ('Filtro de aceite', 'unidad', 'REPUESTO', 0),
                    ('Filtro de combustible', 'unidad', 'REPUESTO', 0),
                    ('Filtro de aire', 'unidad', 'REPUESTO', 0),
                    ('Punta de pulverizadora', 'unidad', 'REPUESTO', 0)""");
        return new Resultado(empresaId, usuarioId, correo);
    }
}

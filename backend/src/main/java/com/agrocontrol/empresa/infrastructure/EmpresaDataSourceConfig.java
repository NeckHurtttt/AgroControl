package com.agrocontrol.empresa.infrastructure;

import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.jdbc.datasource.DelegatingDataSource;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.SQLException;
import java.sql.Statement;

/**
 * Cada conexión que pide la app queda atada a la empresa del usuario: fija app.empresa y baja al rol
 * agrocontrol_app, al que Postgres le aplica las políticas de V17. Sin usuario, vuelve al rol dueño.
 * Se hace en cada préstamo del pool, así una conexión nunca arrastra la empresa de otra petición.
 */
@Configuration
public class EmpresaDataSourceConfig {

    @Bean
    public static BeanPostProcessor empresaDataSourcePostProcessor() {
        return new BeanPostProcessor() {
            @Override
            public Object postProcessAfterInitialization(Object bean, String beanName) {
                return bean instanceof DataSource ds && !(bean instanceof EmpresaDataSource) ? new EmpresaDataSource(ds) : bean;
            }
        };
    }

    static class EmpresaDataSource extends DelegatingDataSource {

        EmpresaDataSource(DataSource destino) {
            super(destino);
        }

        @Override
        public Connection getConnection() throws SQLException {
            return preparar(super.getConnection());
        }

        @Override
        public Connection getConnection(String usuario, String clave) throws SQLException {
            return preparar(super.getConnection(usuario, clave));
        }

        private static Connection preparar(Connection conexion) throws SQLException {
            Long empresa = EmpresaActual.id();
            boolean autoCommit = conexion.getAutoCommit();
            try (Statement st = conexion.createStatement()) {
                if (empresa == null) {
                    st.execute("RESET ROLE; SELECT set_config('app.empresa', '', false)");
                } else {
                    // empresa es un Long: no hay forma de inyectar texto aquí
                    st.execute("SELECT set_config('app.empresa', '" + empresa + "', false); SET ROLE agrocontrol_app");
                }
                if (!autoCommit) conexion.commit();
            } catch (SQLException e) {
                conexion.close();
                throw e;
            }
            return conexion;
        }
    }
}

package com.agrocontrol.auth.infrastructure.security;

import com.agrocontrol.auth.domain.GeneradorToken;
import com.agrocontrol.usuario.domain.Usuario;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwsHeader;
import org.springframework.security.oauth2.jwt.JwtClaimsSet;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.JwtEncoderParameters;
import org.springframework.stereotype.Component;

import java.time.Duration;
import java.time.Instant;

@Component
public class JwtGeneradorToken implements GeneradorToken {

    private final JwtEncoder encoder;
    private final Duration duracion;
    private final ObjectProvider<JdbcTemplate> jdbc;

    @Autowired
    public JwtGeneradorToken(JwtEncoder encoder, @Value("${agrocontrol.jwt.horas}") long horas,
                             ObjectProvider<JdbcTemplate> jdbc) {
        this.encoder = encoder;
        this.jdbc = jdbc;
        this.duracion = Duration.ofHours(horas);
    }

    @Override
    public String generar(Usuario usuario, String rol) {
        Instant ahora = Instant.now();
        // sub = id del usuario: los controladores lo usan como "quién registra" en vez de confiar en el body
        JwtClaimsSet claims = JwtClaimsSet.builder()
                .issuer("agrocontrol")
                .subject(String.valueOf(usuario.getId()))
                .issuedAt(ahora)
                .expiresAt(ahora.plus(duracion))
                .claim("nombre", usuario.getNombreCompleto())
                .claim("rol", rol)
                .claim("ver", usuario.getTokenVersion())
                // emp = empresa: cada conexión a la base se ata a ella (EmpresaDataSourceConfig + RLS de V17)
                .claim("emp", empresaDe(usuario))
                .build();
        JwsHeader header = JwsHeader.with(MacAlgorithm.HS256).build();
        return encoder.encode(JwtEncoderParameters.from(header, claims)).getTokenValue();
    }

    private long empresaDe(Usuario usuario) {
        JdbcTemplate plantilla = jdbc.getIfAvailable();
        if (plantilla == null || usuario.getId() == null) return 1L;
        Long empresa = plantilla.queryForObject(
                "SELECT id_empresa FROM agrocontrol.usuario WHERE id_usuario = ?", Long.class, usuario.getId());
        return empresa == null ? 1L : empresa;
    }
}

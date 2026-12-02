package com.agrocontrol.uso;

import com.agrocontrol.auth.infrastructure.security.UsuarioAutenticado;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

/** Qué secciones abre cada persona (contador por día) y el botón "Opinar". */
@RestController
public class OpinionController {

    public record Visita(@NotBlank @Pattern(regexp = "[a-z_-]{1,40}") String seccion) {
    }

    public record Comentario(@Pattern(regexp = "IDEA|PROBLEMA|ME_GUSTA") String tipo,
                             @NotBlank @Size(max = 1000) String texto, @Size(max = 120) String pantalla) {
    }

    private final JdbcTemplate jdbc;

    public OpinionController(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @PostMapping("/api/uso/visita")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Transactional
    public void visita(@Valid @RequestBody Visita v, @AuthenticationPrincipal Jwt jwt) {
        jdbc.update("""
                INSERT INTO agrocontrol.uso_pantalla (id_usuario, seccion) VALUES (?, ?)
                ON CONFLICT (id_empresa, id_usuario, seccion, dia) DO UPDATE SET visitas = uso_pantalla.visitas + 1""",
                UsuarioAutenticado.id(jwt).intValue(), v.seccion());
    }

    @PostMapping("/api/comentarios")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> comentar(@Valid @RequestBody Comentario c, @AuthenticationPrincipal Jwt jwt) {
        Integer id = jdbc.queryForObject("""
                INSERT INTO agrocontrol.comentario (id_usuario, tipo, texto, pantalla) VALUES (?, ?, ?, ?) RETURNING id_comentario""",
                Integer.class, UsuarioAutenticado.id(jwt).intValue(), c.tipo() == null ? "IDEA" : c.tipo(), c.texto().strip(), c.pantalla());
        return Map.of("id", id);
    }
}

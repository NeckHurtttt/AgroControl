package com.agrocontrol.empresa.infrastructure;

import com.agrocontrol.auth.infrastructure.security.LimiteIntentosLogin;
import com.agrocontrol.shared.domain.DemasiadosIntentosException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.Map;

@RestController
public class EmpresaController {

    public record RegistroRequest(
            @NotBlank(message = "El nombre de la empresa o estancia es obligatorio.")
            @Size(max = 120, message = "El nombre de la empresa admite como máximo 120 caracteres.") String empresa,
            @NotBlank(message = "Su nombre es obligatorio.")
            @Size(max = 100, message = "El nombre admite como máximo 100 caracteres.") String nombre,
            @NotBlank(message = "El correo es obligatorio.") @Email(message = "El correo no es válido.")
            @Size(max = 150, message = "El correo admite como máximo 150 caracteres.") String email,
            @NotBlank(message = "La contraseña es obligatoria.")
            @Size(min = 8, max = 72, message = "La contraseña debe tener entre 8 y 72 caracteres.") String password) {
    }

    public record EmpresaResponse(Long id, String nombre, LocalDate pruebaHasta, Integer diasDePrueba, boolean activa) {
    }

    private final RegistroEmpresaService registro;
    private final JdbcTemplate jdbc;
    private final LimiteIntentosLogin limite;

    public EmpresaController(RegistroEmpresaService registro, JdbcTemplate jdbc, LimiteIntentosLogin limite) {
        this.registro = registro;
        this.jdbc = jdbc;
        this.limite = limite;
    }

    // Público (SecurityConfig). Después del alta, el front inicia sesión con el mismo correo y contraseña.
    @PostMapping("/api/registro")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> registrar(@Valid @RequestBody RegistroRequest request, HttpServletRequest http) {
        // Frena altas en masa: 5 por IP cada 15 minutos (cuenta todas, no solo las fallidas)
        String clave = "registro:" + http.getRemoteAddr();
        long minutos = limite.minutosBloqueado(clave, clave);
        if (minutos > 0) {
            throw new DemasiadosIntentosException("Demasiados registros desde esta conexión. Espere " + minutos + " minuto(s).");
        }
        limite.registrarFallo(clave, clave);
        RegistroEmpresaService.Resultado r = registro.registrar(request.empresa(), request.nombre(), request.email(),
                request.password());
        return Map.of("empresaId", r.empresaId(), "email", r.email(), "diasDePrueba", RegistroEmpresaService.DIAS_PRUEBA);
    }

    // La empresa del usuario logueado (RLS: solo puede leer la suya)
    @GetMapping("/api/empresa")
    public EmpresaResponse actual() {
        return jdbc.queryForObject("SELECT id_empresa, nombre, prueba_hasta, activa FROM agrocontrol.empresa",
                (rs, i) -> {
                    LocalDate hasta = rs.getObject("prueba_hasta", LocalDate.class);
                    return new EmpresaResponse(rs.getLong("id_empresa"), rs.getString("nombre"), hasta,
                            hasta == null ? null : (int) Math.max(0, ChronoUnit.DAYS.between(LocalDate.now(), hasta)),
                            rs.getBoolean("activa"));
                });
    }
}

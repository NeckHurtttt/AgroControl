package com.agrocontrol.shared.web;

import com.agrocontrol.shared.application.ProjectInfoService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Map;

@RestController
@RequestMapping("/api/health")
public class HealthController {

    private final ProjectInfoService projectInfoService;
    private final boolean demo;
    @Value("${agrocontrol.visita.email:}")
    private String emailVisita;
    private final org.springframework.beans.factory.ObjectProvider<org.springframework.jdbc.core.JdbcTemplate> jdbc;

    public HealthController(ProjectInfoService projectInfoService, @Value("${agrocontrol.demo}") boolean demo,
                            org.springframework.beans.factory.ObjectProvider<org.springframework.jdbc.core.JdbcTemplate> jdbc) {
        this.projectInfoService = projectInfoService;
        this.demo = demo;
        this.jdbc = jdbc;
    }

    /** Para el healthcheck de Docker y el monitoreo: 200 si la app y la base responden, 503 si no. */
    @GetMapping("/listo")
    public org.springframework.http.ResponseEntity<Map<String, Object>> listo() {
        long inicio = System.nanoTime();
        try {
            var plantilla = jdbc.getIfAvailable();
            if (plantilla != null) plantilla.queryForObject("SELECT 1", Integer.class);
            return org.springframework.http.ResponseEntity.ok(Map.of("status", "OK", "baseMs", (System.nanoTime() - inicio) / 1_000_000));
        } catch (RuntimeException e) {
            return org.springframework.http.ResponseEntity.status(503).body(Map.of("status", "SIN_BASE"));
        }
    }

    @GetMapping
    public Map<String, Object> health() {
        return Map.of(
                "status", "OK",
                "application", projectInfoService.projectName(),
                "stage", projectInfoService.backendStage(),
                "timestamp", Instant.now().toString(),
                "demo", demo,
                "visita", emailVisita != null && !emailVisita.isBlank()
        );
    }
}

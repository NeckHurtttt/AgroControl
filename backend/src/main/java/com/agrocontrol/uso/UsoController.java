package com.agrocontrol.uso;

import com.agrocontrol.auth.infrastructure.security.UsuarioAutenticado;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
public class UsoController {

    private final UsoService service;

    public UsoController(UsoService service) {
        this.service = service;
    }

    @GetMapping("/api/empresa/progreso")
    public UsoService.Progreso progreso() {
        return service.progreso();
    }

    @GetMapping("/api/resumen-semanal")
    public UsoService.Resumen resumen() {
        return service.resumenSemanal(LocalDate.now());
    }

    @PostMapping("/api/importar/insumos")
    public UsoService.Importacion importarInsumos(@RequestBody List<UsoService.FilaInsumo> filas, @AuthenticationPrincipal Jwt jwt) {
        return service.importarInsumos(filas, UsuarioAutenticado.id(jwt));
    }

    @PostMapping("/api/importar/parcelas")
    public UsoService.Importacion importarParcelas(@RequestBody List<UsoService.FilaParcela> filas) {
        return service.importarParcelas(filas);
    }
}

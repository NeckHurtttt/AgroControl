package com.agrocontrol.costo.infrastructure.config;

import com.agrocontrol.campana.application.AvanceCampanaService;
import com.agrocontrol.campana.domain.CampanaRepository;
import com.agrocontrol.costo.application.CostoCampanaService;
import com.agrocontrol.costo.domain.CostoRepository;
import com.agrocontrol.parcela.domain.ParcelaRepository;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class CostoConfig {

    @Bean
    public CostoCampanaService costoCampanaService(CostoRepository costoRepository, CampanaRepository campanaRepository,
                                                   ParcelaRepository parcelaRepository,
                                                   AvanceCampanaService avanceService) {
        return new CostoCampanaService(costoRepository, campanaRepository, parcelaRepository, avanceService);
    }
}

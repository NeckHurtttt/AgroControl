package com.agrocontrol.parcela.infrastructure.adapter.out.persistence;

import com.agrocontrol.parcela.domain.Parcela;
import com.agrocontrol.parcela.domain.ParcelaRepository;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public class ParcelaPersistenceAdapter implements ParcelaRepository {

    private final ParcelaJpaRepository jpaRepository;

    public ParcelaPersistenceAdapter(ParcelaJpaRepository jpaRepository) {
        this.jpaRepository = jpaRepository;
    }

    @Override
    public Parcela guardar(Parcela parcela) {
        return ParcelaPersistenceMapper.toDomain(jpaRepository.saveAndFlush(ParcelaPersistenceMapper.toEntity(parcela)));
    }

    @Override
    public Optional<Parcela> buscarPorId(Long id) {
        return jpaRepository.findById(id).map(ParcelaPersistenceMapper::toDomain);
    }

    @Override
    public List<Parcela> listarTodas() {
        return jpaRepository.findAll(Sort.by("id")).stream().map(ParcelaPersistenceMapper::toDomain).toList();
    }

    @Override
    public List<Parcela> listarPorPredio(Long predioId) {
        return jpaRepository.findByPredioIdOrderByIdAsc(predioId)
                .stream().map(ParcelaPersistenceMapper::toDomain).toList();
    }

    @Override
    public boolean existePorPredio(Long predioId) {
        return jpaRepository.existsByPredioId(predioId);
    }

    @Override
    public boolean existeCodigoEnPredio(Long predioId, String codigo) {
        return jpaRepository.existsByPredioIdAndCodigoIgnoreCase(predioId, codigo);
    }

    @Override
    public boolean existeCodigoEnPredioEnOtraParcela(Long predioId, String codigo, Long idExcluido) {
        return jpaRepository.existsByPredioIdAndCodigoIgnoreCaseAndIdNot(predioId, codigo, idExcluido);
    }

    @Override
    public void eliminar(Long id) {
        jpaRepository.deleteById(id);
    }
}

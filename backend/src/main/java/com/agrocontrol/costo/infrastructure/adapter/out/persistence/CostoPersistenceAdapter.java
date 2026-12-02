package com.agrocontrol.costo.infrastructure.adapter.out.persistence;

import com.agrocontrol.costo.domain.CategoriaGasto;
import com.agrocontrol.costo.domain.CostoRepository;
import com.agrocontrol.costo.domain.GastoCampana;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.stereotype.Repository;

import java.math.BigDecimal;
import java.sql.Date;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

// Lecturas y escrituras simples: SQL directo, sin entidades JPA (igual que las equivalencias de insumos).
@Repository
public class CostoPersistenceAdapter implements CostoRepository {

    @PersistenceContext
    private EntityManager entityManager;

    @Override
    public List<GastoCampana> listarGastos(Long campanaId) {
        List<?> filas = entityManager.createNativeQuery("""
                        select id_gasto, id_campana, categoria, concepto, monto_bs, fecha, id_usuario
                        from agrocontrol.gasto_campana where id_campana = :id order by fecha, id_gasto""")
                .setParameter("id", campanaId).getResultList();
        return filas.stream().map(f -> aGasto((Object[]) f)).toList();
    }

    @Override
    public GastoCampana guardarGasto(GastoCampana g) {
        Object id = entityManager.createNativeQuery("""
                        insert into agrocontrol.gasto_campana (id_campana, categoria, concepto, monto_bs, fecha, id_usuario)
                        values (:campana, :categoria, :concepto, :monto, :fecha, :usuario) returning id_gasto""")
                .setParameter("campana", g.campanaId())
                .setParameter("categoria", g.categoria().name())
                .setParameter("concepto", g.concepto())
                .setParameter("monto", g.montoBs())
                .setParameter("fecha", Date.valueOf(g.fecha()))
                .setParameter("usuario", g.usuarioId())
                .getSingleResult();
        return new GastoCampana(((Number) id).longValue(), g.campanaId(), g.categoria(), g.concepto(), g.montoBs(),
                g.fecha(), g.usuarioId());
    }

    @Override
    public boolean borrarGasto(Long campanaId, Long gastoId) {
        return entityManager.createNativeQuery(
                        "delete from agrocontrol.gasto_campana where id_gasto = :gasto and id_campana = :campana")
                .setParameter("gasto", gastoId).setParameter("campana", campanaId).executeUpdate() > 0;
    }

    @Override
    public Optional<BigDecimal> precioVenta(Long campanaId) {
        List<?> fila = entityManager.createNativeQuery(
                        "select precio_venta_bs_t from agrocontrol.campana where id_campana = :id")
                .setParameter("id", campanaId).getResultList();
        return fila.isEmpty() || fila.get(0) == null ? Optional.empty() : Optional.of(decimal(fila.get(0)));
    }

    @Override
    public void fijarPrecioVenta(Long campanaId, BigDecimal precio) {
        entityManager.createNativeQuery("update agrocontrol.campana set precio_venta_bs_t = :precio where id_campana = :id")
                .setParameter("precio", precio).setParameter("id", campanaId).executeUpdate();
    }

    @Override
    public Map<Long, BigDecimal> costoPromedioPorInsumo() {
        List<?> filas = entityManager.createNativeQuery("""
                        select id_insumo, sum(cantidad * precio_unitario_bs) / sum(cantidad)
                        from agrocontrol.movimiento_insumo
                        where tipo = 'ENTRADA' and not anulado and precio_unitario_bs is not null
                        group by id_insumo""")
                .getResultList();
        Map<Long, BigDecimal> promedios = new HashMap<>();
        for (Object f : filas) {
            Object[] fila = (Object[]) f;
            promedios.put(((Number) fila[0]).longValue(), decimal(fila[1]));
        }
        return promedios;
    }

    @Override
    public Map<CategoriaGasto, BigDecimal> costosOperativos(Long campanaId) {
        Object[] f = (Object[]) entityManager.createNativeQuery("""
                        select
                          (select coalesce(sum(u.horas * coalesce(m.costo_hora_bs, 0)), 0)
                                + coalesce(sum(u.diesel_l * p.promedio), 0)
                           from agrocontrol.uso_maquina u
                           join agrocontrol.maquina m using (id_maquina)
                           left join agrocontrol.movimiento_insumo mv on mv.id_movimiento = u.id_movimiento
                           left join (select id_insumo, sum(cantidad * precio_unitario_bs) / sum(cantidad) as promedio
                                      from agrocontrol.movimiento_insumo
                                      where tipo = 'ENTRADA' and not anulado and precio_unitario_bs is not null
                                      group by id_insumo) p on p.id_insumo = mv.id_insumo
                           where u.id_campana = :id),
                          (select coalesce(sum(monto_bs), 0) from agrocontrol.jornal where id_campana = :id),
                          (select coalesce(sum(monto_bs), 0) from agrocontrol.servicio_contratista where id_campana = :id)""")
                .setParameter("id", campanaId).getSingleResult();
        Map<CategoriaGasto, BigDecimal> r = new java.util.EnumMap<>(CategoriaGasto.class);
        r.put(CategoriaGasto.MAQUINARIA, decimal(f[0]));
        r.put(CategoriaGasto.MANO_DE_OBRA, decimal(f[1]));
        r.put(CategoriaGasto.CONTRATISTA, decimal(f[2]));
        return r;
    }

    @Override
    public Optional<BigDecimal> ingresoPorVentas(Long campanaId) {
        Object neto = entityManager.createNativeQuery(
                        "select sum(toneladas * precio_bs_t - descuentos_bs) from agrocontrol.venta_grano where id_campana = :id")
                .setParameter("id", campanaId).getSingleResult();
        return neto == null ? Optional.empty() : Optional.of(decimal(neto));
    }

    @Override
    public Map<String, BigDecimal> presupuesto(Long campanaId) {
        List<?> filas = entityManager.createNativeQuery(
                        "select rubro, monto_bs from agrocontrol.presupuesto_campana where id_campana = :id")
                .setParameter("id", campanaId).getResultList();
        Map<String, BigDecimal> r = new HashMap<>();
        for (Object f : filas) r.put((String) ((Object[]) f)[0], decimal(((Object[]) f)[1]));
        return r;
    }

    @Override
    public void fijarPresupuesto(Long campanaId, String rubro, BigDecimal montoBs) {
        if (montoBs == null) {
            entityManager.createNativeQuery("delete from agrocontrol.presupuesto_campana where id_campana = :id and rubro = :r")
                    .setParameter("id", campanaId).setParameter("r", rubro).executeUpdate();
            return;
        }
        entityManager.createNativeQuery("""
                        insert into agrocontrol.presupuesto_campana (id_campana, rubro, monto_bs) values (:id, :r, :m)
                        on conflict (id_campana, rubro) do update set monto_bs = excluded.monto_bs""")
                .setParameter("id", campanaId).setParameter("r", rubro).setParameter("m", montoBs).executeUpdate();
    }

    private static GastoCampana aGasto(Object[] f) {
        return new GastoCampana(((Number) f[0]).longValue(), ((Number) f[1]).longValue(),
                CategoriaGasto.valueOf((String) f[2]), (String) f[3], decimal(f[4]), fecha(f[5]),
                ((Number) f[6]).longValue());
    }

    private static BigDecimal decimal(Object valor) {
        return valor instanceof BigDecimal b ? b : new BigDecimal(valor.toString());
    }

    private static LocalDate fecha(Object valor) {
        return valor instanceof LocalDate d ? d : ((Date) valor).toLocalDate();
    }
}

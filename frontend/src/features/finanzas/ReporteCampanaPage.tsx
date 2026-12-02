import { Link, useParams } from 'react-router';
import Barras from '../../components/ui/Barras';
import Button from '../../components/ui/Button';
import { useCarga } from '../../hooks/useCarga';
import { formatCantidad, formatFecha, hoyISO } from '../../utils/formato';
import { NOMBRE_GASTO, NOMBRE_RUBRO } from '../campanas/models/CostoCampana';
import { campanaService } from '../campanas/services/campanaService';
import { apiFetch } from '../../api/apiClient';
import { bs, finanzasService, usd } from './finanzasService';

// Una hoja para el dueño, el banco o el seguro: Imprimir → "Guardar como PDF".
export default function ReporteCampanaPage() {
  const id = Number(useParams().id);
  const { datos, loading, error } = useCarga(async (signal) => {
    const [costo, avance, tc, ventas, empresa, campanas] = await Promise.all([
      campanaService.costos(id, signal), campanaService.avance(id, signal), finanzasService.tipoCambio(signal),
      finanzasService.ventas(signal), apiFetch<{ nombre: string }>('/empresa', { signal }),
      import('../operacion/operacionService').then((m) => m.operacionService.campanas(signal)),
    ]);
    return { costo, avance, tc: tc.bsPorUsd, ventas: ventas.filter((v) => v.campanaId === id), empresa: empresa.nombre,
      titulo: campanas.find((c) => c.id === id)?.etiqueta ?? `Campaña ${id}` };
  }, null, id);

  if (loading && !datos) return <div className="state-card">Armando reporte...</div>;
  if (error || !datos) return <div className="state-card error">{error ?? 'No se pudo armar el reporte'}</div>;
  const { costo: c, avance: a, tc } = datos;
  const desglose = [
    ...c.insumos.filter((i) => i.costoBs !== null).map((i) => ({ clave: `i${i.insumoId}`, etiqueta: i.nombre, valor: i.costoBs ?? 0, texto: bs(i.costoBs) })),
    ...c.gastosPorCategoria.map((g) => ({ clave: g.categoria, etiqueta: NOMBRE_GASTO[g.categoria], valor: g.montoBs, texto: bs(g.montoBs) })),
  ].sort((x, y) => y.valor - x.valor);

  return (
    <article className="reporte">
      <div className="no-imprimir acciones">
        <Link to={`/campanas/${id}`}>← Volver a la campaña</Link>
        <Button type="button" onClick={() => window.print()}>Imprimir / guardar PDF</Button>
      </div>
      <header className="reporte__cabecera">
        <div>
          <small className="muted">{datos.empresa} · reporte de campaña</small>
          <h1>{datos.titulo}</h1>
          <p className="muted">Generado el {formatFecha(hoyISO())} · tipo de cambio Bs {tc} por US$</p>
        </div>
      </header>

      <section className="reporte__cifras">
        {[
          ['Superficie', c.areaHa === null ? '—' : `${c.areaHa} ha`],
          ['Cosecha neta', `${c.toneladasNetas} t${c.rendimientoTPorHa !== null ? ` · ${c.rendimientoTPorHa} t/ha` : ''}`],
          ['Costo total', `${bs(c.costoTotalBs)} · ${usd(c.costoTotalBs, tc)}`],
          ['Costo por ha', `${bs(c.costoPorHaBs)} · ${usd(c.costoPorHaBs, tc)}`],
          ['Costo por t', bs(c.costoPorToneladaBs)],
          [c.ingresoDeVentas ? 'Ingreso (ventas)' : 'Ingreso estimado', `${bs(c.ingresoBs)} · ${usd(c.ingresoBs, tc)}`],
          ['Margen', `${bs(c.margenBs)} · ${usd(c.margenBs, tc)}`],
          ['Margen por ha', bs(c.margenPorHaBs)],
        ].map(([k, v]) => <div key={k}><span>{k}</span><strong>{v}</strong></div>)}
      </section>
      {c.rendimientoEquilibrioTPorHa !== null && <p>Rendimiento de equilibrio: <strong>{c.rendimientoEquilibrioTPorHa} t/ha</strong>.</p>}

      <h2>Labores</h2>
      <p>{a.laboresEjecutadas} de {a.laboresTotal} ejecutadas · {a.incidenciasTotal} incidencias ({a.incidenciasAbiertas} abiertas)</p>

      <h2>En qué se fue la plata</h2>
      <Barras nombre="Costo por rubro" filas={desglose} />

      {c.presupuesto.some((l) => l.presupuestoBs !== null) && (
        <>
          <h2>Presupuesto contra lo real</h2>
          <table className="data-table tabla-compacta">
            <thead><tr><th>Rubro</th><th className="num">Presupuesto</th><th className="num">Real</th></tr></thead>
            <tbody>{c.presupuesto.filter((l) => l.presupuestoBs !== null || l.realBs > 0).map((l) => (
              <tr key={l.rubro}><td>{NOMBRE_RUBRO[l.rubro]}</td><td className="num">{bs(l.presupuestoBs)}</td>
                <td className={`num ${l.presupuestoBs !== null && l.realBs > l.presupuestoBs ? 'texto-alerta' : ''}`}>{bs(l.realBs)}</td></tr>))}</tbody>
          </table>
        </>
      )}

      <h2>Insumos usados</h2>
      <table className="data-table tabla-compacta">
        <thead><tr><th>Insumo</th><th className="num">Cantidad</th><th className="num">Costo</th></tr></thead>
        <tbody>{c.insumos.map((i) => <tr key={i.insumoId}><td>{i.nombre}</td><td className="num">{formatCantidad(i.cantidad, i.unidadMedida)}</td><td className="num">{bs(i.costoBs)}</td></tr>)}</tbody>
      </table>

      {datos.ventas.length > 0 && (
        <>
          <h2>Ventas</h2>
          <table className="data-table tabla-compacta">
            <thead><tr><th>Fecha</th><th>Comprador</th><th className="num">Toneladas</th><th className="num">Neto</th></tr></thead>
            <tbody>{datos.ventas.map((v) => <tr key={v.id}><td>{formatFecha(v.fecha)}</td><td>{v.comprador}</td><td className="num">{v.toneladas}</td><td className="num">{bs(v.netoBs)}</td></tr>)}</tbody>
          </table>
        </>
      )}
      <p className="muted reporte__pie">AgroControl · los costos de insumos usan el precio promedio de compra; los valores en US$ usan el tipo de cambio cargado.</p>
    </article>
  );
}

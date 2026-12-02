import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import PageHeading from '../../components/common/PageHeading';
import StatsGrid from '../../components/common/StatsGrid';
import Barras from '../../components/ui/Barras';
import Button from '../../components/ui/Button';
import EmptyState from '../../components/ui/EmptyState';
import ExportarBotones from '../../components/ui/ExportarBotones';
import { useCarga } from '../../hooks/useCarga';
import { formatFecha, hoyISO } from '../../utils/formato';
import { operacionService } from '../operacion/operacionService';
import { bs, finanzasService, usd } from './finanzasService';

type Pestana = 'pagar' | 'ventas' | 'comparar' | 'libro';
const PESTANAS: Record<Pestana, string> = { pagar: 'Por pagar', ventas: 'Ventas de grano', comparar: 'Comparar campañas', libro: 'Libro de gastos' };

const cargar = async (signal: AbortSignal) => {
  const [tc, porPagar, cuentas, ventas, comparativo, campanas] = await Promise.all([
    finanzasService.tipoCambio(signal), finanzasService.porPagar(signal), finanzasService.cuentas(signal),
    finanzasService.ventas(signal), finanzasService.comparativo(signal), operacionService.campanas(signal),
  ]);
  return { tc, porPagar, cuentas, ventas, comparativo, campanas };
};
type Datos = Awaited<ReturnType<typeof cargar>>;
const num = (v: string) => (v.trim() === '' ? null : Number(v));

export default function FinanzasPage() {
  const { datos, loading, error, recargar } = useCarga(cargar, null as Datos | null);
  const [pestana, setPestana] = useState<Pestana>('pagar');
  const [tcNuevo, setTcNuevo] = useState('');
  const [aviso, setAviso] = useState('');

  if (loading && !datos) return <div className="state-card">Cargando finanzas...</div>;
  if (error) return <div className="state-card error">{error}</div>;
  if (!datos) return null;
  const tc = datos.tc.bsPorUsd;
  const porCobrar = datos.ventas.filter((v) => !v.cobrado).reduce((s, v) => s + v.netoBs, 0);

  const accion = async (fn: () => Promise<unknown>, ok: string) => {
    try { await fn(); setAviso(ok); recargar(); } catch (err) { setAviso(err instanceof Error ? err.message : 'No se pudo guardar'); }
  };

  return (
    <section className="feature-page">
      <PageHeading eyebrow="ADMINISTRACIÓN" titulo="Finanzas"
        descripcion="Lo que se debe, lo que se vendió, cómo rinde cada campaña y el libro de gastos para el contador." />
      <StatsGrid stats={[
        { etiqueta: 'Total por pagar', valor: bs(datos.porPagar.totalBs) },
        { etiqueta: 'Pagos vencidos', valor: bs(datos.porPagar.vencidoBs) },
        { etiqueta: 'Ventas por cobrar', valor: bs(porCobrar) },
        { etiqueta: `Dólar (${formatFecha(datos.tc.fecha)})`, valor: `Bs ${tc}` },
      ]} />
      <form className="costos-precio" onSubmit={(e) => { e.preventDefault(); if (Number(tcNuevo) > 0) accion(() => finanzasService.fijarTipoCambio(Number(tcNuevo)), 'Tipo de cambio actualizado.'); }}>
        <label>Tipo de cambio de hoy (Bs por US$)<input type="number" step="0.0001" min="0" value={tcNuevo} onChange={(e) => setTcNuevo(e.target.value)} placeholder={String(tc)} /></label>
        <Button variant="secondary" type="submit" disabled={!(Number(tcNuevo) > 0)}>Guardar</Button>
      </form>
      {aviso && <div className="form-success">{aviso}</div>}

      <div className="pestanas" role="tablist">
        {(Object.keys(PESTANAS) as Pestana[]).map((p) => (
          <button key={p} role="tab" aria-selected={pestana === p} className={`chip${pestana === p ? ' chip--activo' : ''}`} onClick={() => setPestana(p)}>{PESTANAS[p]}</button>
        ))}
      </div>

      {pestana === 'pagar' && <PorPagarTab datos={datos} tc={tc} accion={accion} />}
      {pestana === 'ventas' && <VentasTab datos={datos} tc={tc} accion={accion} />}
      {pestana === 'comparar' && <CompararTab datos={datos} tc={tc} />}
      {pestana === 'libro' && <LibroTab />}
    </section>
  );
}

type Accion = (fn: () => Promise<unknown>, ok: string) => Promise<void>;

function PorPagarTab({ datos, tc, accion }: { datos: Datos; tc: number; accion: Accion }) {
  const [f, setF] = useState({ proveedor: '', concepto: '', montoBs: '', vence: hoyISO() });
  const [pago, setPago] = useState<{ id: number; monto: string } | null>(null);
  const pendientes = datos.cuentas.filter((c) => c.saldoBs > 0);
  return (
    <>
      <p className="muted">Compras a crédito y otras deudas. Además se deben {bs(datos.porPagar.contratistasBs)} a contratistas
        y {bs(datos.porPagar.jornalesBs)} en jornales (ver <Link to="/personal">Personal</Link>).</p>
      {pendientes.length === 0 ? <EmptyState title="No hay cuentas pendientes." /> : (
        <div className="table-card"><div className="table-responsive">
          <table className="data-table tabla-compacta">
            <thead><tr><th>Vence</th><th>Proveedor</th><th className="num">Saldo</th><th /></tr></thead>
            <tbody>{pendientes.map((c) => (
              <tr key={c.id}>
                <td className={c.vencida ? 'texto-alerta' : ''}>{formatFecha(c.vence)}{c.vencida ? ' · vencida' : ''}</td>
                <td>{c.proveedor}<br /><small className="muted">{c.concepto}</small></td>
                <td className="num"><strong>{bs(c.saldoBs)}</strong><br /><small className="muted">{usd(c.saldoBs, tc)} · de {bs(c.montoBs)}</small></td>
                <td>{pago?.id === c.id ? (
                  <form className="acciones" onSubmit={(e) => { e.preventDefault(); accion(() => finanzasService.pagarCuenta(c.id, Number(pago.monto)), 'Pago registrado.').then(() => setPago(null)); }}>
                    <input className="input-num" type="number" step="0.01" min="0" max={c.saldoBs} value={pago.monto} onChange={(e) => setPago({ id: c.id, monto: e.target.value })} aria-label="Monto del pago" autoFocus />
                    <Button size="sm" type="submit">Pagar</Button>
                  </form>
                ) : <Button size="sm" variant="secondary" onClick={() => setPago({ id: c.id, monto: String(c.saldoBs) })}>Registrar pago</Button>}</td>
              </tr>))}</tbody>
          </table>
        </div></div>
      )}
      <form className="entity-form" noValidate onSubmit={(e: FormEvent) => { e.preventDefault(); if (f.proveedor && f.concepto && Number(f.montoBs) > 0)
        accion(() => finanzasService.crearCuenta({ ...f, montoBs: Number(f.montoBs) }), 'Cuenta registrada.').then(() => setF({ proveedor: '', concepto: '', montoBs: '', vence: hoyISO() })); }}>
        <h3 className="panel-title">Nueva cuenta por pagar</h3>
        <p className="muted">Las compras de insumos a crédito se cargan solas desde "Registrar compra".</p>
        <div className="form-grid">
          <label>Proveedor<input value={f.proveedor} onChange={(e) => setF({ ...f, proveedor: e.target.value })} maxLength={120} /></label>
          <label>Concepto<input value={f.concepto} onChange={(e) => setF({ ...f, concepto: e.target.value })} maxLength={150} placeholder="Cuota del tractor, arriendo..." /></label>
          <label>Monto (Bs)<input type="number" step="0.01" min="0" value={f.montoBs} onChange={(e) => setF({ ...f, montoBs: e.target.value })} />
            {num(f.montoBs) && <small className="muted">{usd(Number(f.montoBs), tc)}</small>}</label>
          <label>Vence<input type="date" value={f.vence} onChange={(e) => setF({ ...f, vence: e.target.value })} /></label>
        </div>
        <div className="form-actions"><Button type="submit">Guardar cuenta</Button></div>
      </form>
    </>
  );
}

function VentasTab({ datos, tc, accion }: { datos: Datos; tc: number; accion: Accion }) {
  const [f, setF] = useState({ campanaId: '', comprador: '', fecha: hoyISO(), toneladas: '', precioBsT: '', descuentosBs: '', documento: '' });
  const neto = (Number(f.toneladas) || 0) * (Number(f.precioBsT) || 0) - (Number(f.descuentosBs) || 0);
  const etiqueta = (id: number) => datos.campanas.find((c) => c.id === id)?.etiqueta ?? `Campaña ${id}`;
  return (
    <>
      {datos.ventas.length === 0 ? <EmptyState title="Todavía no hay ventas cargadas." /> : (
        <div className="table-card"><div className="table-responsive">
          <table className="data-table tabla-compacta">
            <thead><tr><th>Fecha</th><th>Comprador</th><th className="num">t × precio</th><th className="num">Neto</th><th /></tr></thead>
            <tbody>{datos.ventas.map((v) => (
              <tr key={v.id}>
                <td>{formatFecha(v.fecha)}</td>
                <td>{v.comprador}{v.documento && ` · ${v.documento}`}<br /><small className="muted">{etiqueta(v.campanaId)}</small></td>
                <td className="num">{v.toneladas} t × {bs(v.precioBsT)}{v.descuentosBs > 0 && <><br /><small className="muted">− {bs(v.descuentosBs)} descuentos</small></>}</td>
                <td className="num"><strong>{bs(v.netoBs)}</strong><br /><small className="muted">{usd(v.netoBs, tc)}</small></td>
                <td>{v.cobrado ? <span className="status-badge status-active">Cobrado</span>
                  : <Button size="sm" variant="secondary" onClick={() => accion(() => finanzasService.cobrar(v.id), 'Venta marcada como cobrada.')}>Cobrado</Button>}</td>
              </tr>))}</tbody>
          </table>
        </div></div>
      )}
      <form className="entity-form" noValidate onSubmit={(e) => { e.preventDefault(); if (f.campanaId && f.comprador && Number(f.toneladas) > 0 && Number(f.precioBsT) > 0)
        accion(() => finanzasService.registrarVenta({ ...f, campanaId: Number(f.campanaId), toneladas: Number(f.toneladas), precioBsT: Number(f.precioBsT),
          descuentosBs: num(f.descuentosBs), documento: f.documento || null }), 'Venta registrada: ahora el margen de la campaña usa lo vendido.')
          .then(() => setF({ ...f, toneladas: '', descuentosBs: '', documento: '' })); }}>
        <h3 className="panel-title">Registrar venta de grano</h3>
        <div className="form-grid">
          <label>Campaña<select value={f.campanaId} onChange={(e) => setF({ ...f, campanaId: e.target.value })}><option value="">Elija</option>{datos.campanas.map((c) => <option key={c.id} value={c.id}>{c.etiqueta}</option>)}</select></label>
          <label>Comprador (silo, acopiador)<input value={f.comprador} onChange={(e) => setF({ ...f, comprador: e.target.value })} maxLength={120} /></label>
          <label>Toneladas<input type="number" step="0.001" min="0" value={f.toneladas} onChange={(e) => setF({ ...f, toneladas: e.target.value })} /></label>
          <label>Precio (Bs por t)<input type="number" step="0.01" min="0" value={f.precioBsT} onChange={(e) => setF({ ...f, precioBsT: e.target.value })} />
            {num(f.precioBsT) && <small className="muted">{usd(Number(f.precioBsT), tc)} por t</small>}</label>
          <label>Descuentos (Bs: humedad, secado, flete)<input type="number" step="0.01" min="0" value={f.descuentosBs} onChange={(e) => setF({ ...f, descuentosBs: e.target.value })} /></label>
          <label>Fecha<input type="date" max={hoyISO()} value={f.fecha} onChange={(e) => setF({ ...f, fecha: e.target.value })} /></label>
          <label>Contrato o boleta<input value={f.documento} onChange={(e) => setF({ ...f, documento: e.target.value })} maxLength={40} /></label>
        </div>
        {neto > 0 && <p>Neto: <strong>{bs(neto)}</strong> · {usd(neto, tc)}</p>}
        <div className="form-actions"><Button type="submit">Guardar venta</Button></div>
      </form>
    </>
  );
}

function CompararTab({ datos, tc }: { datos: Datos; tc: number }) {
  const filas = datos.comparativo;
  if (filas.length === 0) return <EmptyState title="No hay campañas para comparar." />;
  const conMargen = filas.filter((f) => f.margenPorHaBs !== null);
  return (
    <>
      <div className="barra-resultados">
        <h2 className="ficha-seccion">Campaña contra campaña</h2>
        <ExportarBotones titulo="Comparación de campañas" filas={filas} columnas={[
          { titulo: 'Campaña', valor: (f) => f.campana }, { titulo: 'Inicio', valor: (f) => formatFecha(f.inicio) },
          { titulo: 'Ha', valor: (f) => f.areaHa ?? '' }, { titulo: 'Costo total Bs', valor: (f) => f.costoTotalBs },
          { titulo: 'Costo Bs/ha', valor: (f) => f.costoPorHaBs ?? '' }, { titulo: 'Rinde t/ha', valor: (f) => f.rendimientoTPorHa ?? '' },
          { titulo: 'Costo Bs/t', valor: (f) => f.costoPorToneladaBs ?? '' }, { titulo: 'Ingreso Bs', valor: (f) => f.ingresoBs ?? '' },
          { titulo: 'Margen Bs', valor: (f) => f.margenBs ?? '' }, { titulo: 'Margen Bs/ha', valor: (f) => f.margenPorHaBs ?? '' },
        ]} />
      </div>
      <div className="table-card"><div className="table-responsive">
        <table className="data-table tabla-compacta">
          <thead><tr><th>Campaña</th><th className="num">Costo/ha</th><th className="num">Rinde</th><th className="num">Costo/t</th><th className="num">Margen/ha</th><th /></tr></thead>
          <tbody>{filas.map((f) => (
            <tr key={f.campanaId}>
              <td>{f.campana}<br /><small className="muted">{formatFecha(f.inicio)} · {f.estado.replace(/_/g, ' ').toLowerCase()}{f.areaHa ? ` · ${f.areaHa} ha` : ''}</small></td>
              <td className="num">{bs(f.costoPorHaBs)}<br /><small className="muted">{usd(f.costoPorHaBs, tc)}</small></td>
              <td className="num">{f.rendimientoTPorHa == null ? '—' : `${f.rendimientoTPorHa} t/ha`}</td>
              <td className="num">{bs(f.costoPorToneladaBs)}</td>
              <td className={`num ${f.margenPorHaBs !== null && f.margenPorHaBs < 0 ? 'texto-alerta' : ''}`}>{bs(f.margenPorHaBs)}</td>
              <td><Link to={`/campanas/${f.campanaId}/reporte`}>Reporte</Link></td>
            </tr>))}</tbody>
        </table>
      </div></div>
      {conMargen.length > 1 && (
        <>
          <h3 className="ficha-seccion">Margen por hectárea</h3>
          <Barras nombre="Margen por hectárea" filas={conMargen.map((f) => ({ clave: f.campanaId, etiqueta: f.campana, valor: Math.max(0, f.margenPorHaBs ?? 0), texto: bs(f.margenPorHaBs) }))} />
        </>
      )}
    </>
  );
}

function LibroTab() {
  const [rango, setRango] = useState(() => ({ desde: `${hoyISO().slice(0, 4)}-01-01`, hasta: hoyISO() }));
  const { datos: asientos, loading } = useCarga((signal) => finanzasService.libro(rango.desde, rango.hasta, signal), [], `${rango.desde}:${rango.hasta}`);
  const total = asientos.reduce((s, a) => s + a.montoBs, 0);
  return (
    <>
      <div className="barra-resultados">
        <div className="acciones">
          <label>Desde<input type="date" value={rango.desde} onChange={(e) => setRango({ ...rango, desde: e.target.value })} /></label>
          <label>Hasta<input type="date" value={rango.hasta} onChange={(e) => setRango({ ...rango, hasta: e.target.value })} /></label>
        </div>
        <ExportarBotones titulo={`Libro de gastos ${rango.desde} a ${rango.hasta}`} filas={asientos} columnas={[
          { titulo: 'Fecha', valor: (a) => a.fecha }, { titulo: 'Tipo', valor: (a) => a.tipo }, { titulo: 'Concepto', valor: (a) => a.concepto },
          { titulo: 'Campaña', valor: (a) => a.campana ?? '' }, { titulo: 'Monto Bs', valor: (a) => a.montoBs },
        ]} />
      </div>
      <p>{loading ? 'Cargando...' : `${asientos.length} movimientos · total ${bs(total)}`}</p>
      {asientos.length > 0 && (
        <div className="table-card"><div className="table-responsive">
          <table className="data-table tabla-compacta">
            <thead><tr><th>Fecha</th><th>Tipo</th><th>Concepto</th><th className="num">Monto</th></tr></thead>
            <tbody>{asientos.map((a, i) => (
              <tr key={i}><td>{formatFecha(a.fecha)}</td><td>{a.tipo}</td><td>{a.concepto}{a.campana && <><br /><small className="muted">{a.campana}</small></>}</td><td className="num">{bs(a.montoBs)}</td></tr>
            ))}</tbody>
          </table>
        </div></div>
      )}
    </>
  );
}

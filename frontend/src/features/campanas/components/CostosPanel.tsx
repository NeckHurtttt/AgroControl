import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ApiError } from '../../../api/apiClient';
import Barras from '../../../components/ui/Barras';
import Button from '../../../components/ui/Button';
import ConfirmDialog from '../../../components/ui/ConfirmDialog';
import { useCarga } from '../../../hooks/useCarga';
import { formatCantidad, formatFecha, hoyISO } from '../../../utils/formato';
import CategoriaIcono from '../../insumos/components/CategoriaIcono';
import { NOMBRE_GASTO, NOMBRE_RUBRO, type CategoriaGasto, type CostoCampana, type GastoCampana } from '../models/CostoCampana';
import { campanaService } from '../services/campanaService';

const bs = new Intl.NumberFormat('es-BO', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
const bs2 = new Intl.NumberFormat('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const montoBs = (valor: number | null) => (valor === null ? '—' : `Bs ${bs.format(valor)}`);

function Tarjeta({ etiqueta, valor, detalle, tono }: { etiqueta: string; valor: string; detalle?: string; tono?: 'ok' | 'alerta' }) {
  return (
    <div className={`stat-card costo-tarjeta${tono ? ` costo-tarjeta--${tono}` : ''}`}>
      <div>
        <span>{etiqueta}</span>
        <strong>{valor}</strong>
        {detalle && <small className="muted">{detalle}</small>}
      </div>
    </div>
  );
}

// Cuánto cuesta la campaña por hectárea y por tonelada, y cuánto deja con el precio de venta.
export default function CostosPanel({ campanaId }: { campanaId: number }) {
  const { datos: costo, loading, error, recargar } = useCarga<CostoCampana | null>(
    (signal) => campanaService.costos(campanaId, signal),
    null,
    campanaId,
  );

  const [precio, setPrecio] = useState('');
  const [editandoPrecio, setEditandoPrecio] = useState(false);
  const [categoria, setCategoria] = useState<CategoriaGasto>('MAQUINARIA');
  const [concepto, setConcepto] = useState('');
  const [monto, setMonto] = useState('');
  const [fecha, setFecha] = useState(hoyISO());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [apiError, setApiError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [borrar, setBorrar] = useState<GastoCampana | null>(null);
  const [plan, setPlan] = useState<Record<string, string> | null>(null);

  const guardarPlan = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!plan) return;
    try {
      setGuardando(true);
      await campanaService.fijarPresupuesto(campanaId, Object.fromEntries(
        Object.entries(plan).map(([rubro, v]) => [rubro, v.trim() === '' ? null : Number(v)])));
      setPlan(null);
      recargar();
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'No se pudo guardar el presupuesto');
    } finally {
      setGuardando(false);
    }
  };

  const guardarPrecio = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const valor = precio.trim() === '' ? null : Number(precio);
    if (valor !== null && !(valor > 0)) {
      setErrors({ precioVentaBsT: 'El precio debe ser mayor que cero.' });
      return;
    }
    try {
      setGuardando(true);
      await campanaService.fijarPrecioVenta(campanaId, valor);
      setEditandoPrecio(false);
      setErrors({});
      recargar();
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'No se pudo guardar el precio');
    } finally {
      setGuardando(false);
    }
  };

  const agregarGasto = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setApiError('');
    const errores: Record<string, string> = {};
    if (!concepto.trim()) errores.concepto = 'Escriba en qué se gastó.';
    if (!(Number(monto) > 0)) errores.montoBs = 'El monto debe ser mayor que cero.';
    setErrors(errores);
    if (Object.keys(errores).length > 0) return;
    try {
      setGuardando(true);
      await campanaService.registrarGasto(campanaId, { categoria, concepto: concepto.trim(), montoBs: Number(monto), fecha });
      setConcepto('');
      setMonto('');
      recargar();
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.campos);
      setApiError(err instanceof Error ? err.message : 'No se pudo registrar el gasto');
    } finally {
      setGuardando(false);
    }
  };

  const confirmarBorrado = async () => {
    if (!borrar) return;
    try {
      setGuardando(true);
      await campanaService.eliminarGasto(campanaId, borrar.id);
      recargar();
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'No se pudo eliminar el gasto');
    } finally {
      setGuardando(false);
      setBorrar(null);
    }
  };

  if (loading && !costo) return <div className="entity-form"><p className="muted">Calculando costos...</p></div>;
  if (error) return <div className="entity-form"><div className="form-error">{error}</div></div>;
  if (!costo) return null;

  const desglose = [
    ...costo.insumos.filter((i) => i.costoBs !== null).map((i) => ({
      clave: `i${i.insumoId}`,
      etiqueta: <><CategoriaIcono valor={i.categoria} /> {i.nombre}</>,
      valor: i.costoBs ?? 0,
      texto: montoBs(i.costoBs),
    })),
    ...costo.gastosPorCategoria.map((g) => ({
      clave: `g${g.categoria}`,
      etiqueta: NOMBRE_GASTO[g.categoria],
      valor: g.montoBs,
      texto: montoBs(g.montoBs),
    })),
  ].sort((a, b) => b.valor - a.valor);

  const margenTono = costo.margenBs === null ? undefined : costo.margenBs >= 0 ? 'ok' : 'alerta';

  return (
    <div className="entity-form costos-panel">
      <div className="barra-resultados">
        <h3 className="panel-title">Costos y margen</h3>
        <Link to={`/campanas/${campanaId}/reporte`}>Reporte para imprimir</Link>
      </div>

      <div className="stats-grid">
        <Tarjeta
          etiqueta="Costo total"
          valor={montoBs(costo.costoTotalBs)}
          detalle={`Insumos ${montoBs(costo.costoInsumosBs)} · Otros ${montoBs(costo.otrosGastosBs)}`}
        />
        <Tarjeta
          etiqueta="Costo por hectárea"
          valor={costo.costoPorHaBs === null ? '—' : `Bs ${bs.format(costo.costoPorHaBs)}/ha`}
          detalle={costo.areaHa === null ? 'Falta el área de la parcela' : `${formatCantidad(costo.areaHa, 'ha')}`}
        />
        <Tarjeta
          etiqueta="Costo por tonelada"
          valor={costo.costoPorToneladaBs === null ? '—' : `Bs ${bs.format(costo.costoPorToneladaBs)}/t`}
          detalle={costo.toneladasNetas > 0 ? `${formatCantidad(costo.toneladasNetas, 't')} netas` : 'Sin cosecha todavía'}
        />
        <Tarjeta
          etiqueta="Margen"
          valor={montoBs(costo.margenBs)}
          tono={margenTono}
          detalle={costo.margenPorHaBs === null
            ? (costo.precioVentaBsT === null ? 'Cargue el precio de venta' : 'Se calcula al cosechar')
            : `Bs ${bs.format(costo.margenPorHaBs)}/ha · ${costo.ingresoDeVentas ? 'vendido' : 'ingreso estimado'} ${montoBs(costo.ingresoBs)}`}
        />
      </div>

      {costo.rendimientoEquilibrioTPorHa !== null && (
        <p className="costos-equilibrio">
          Para no perder plata con este precio, la campaña necesita rendir <strong>{bs2.format(costo.rendimientoEquilibrioTPorHa)} t/ha</strong>
          {costo.rendimientoTPorHa !== null && <> (rindió {bs2.format(costo.rendimientoTPorHa)} t/ha)</>}.
        </p>
      )}
      {costo.insumosSinPrecio > 0 && (
        <p className="form-error">
          {costo.insumosSinPrecio === 1 ? '1 insumo usado no tiene' : `${costo.insumosSinPrecio} insumos usados no tienen`} precio de compra: el costo real es mayor.
          Cargue el precio en la próxima compra.
        </p>
      )}

      <form className="costos-precio" onSubmit={guardarPrecio} noValidate>
        {editandoPrecio ? (
          <>
            <label>
              Precio de venta (Bs por tonelada)
              <input type="number" step="0.01" min="0" value={precio} onChange={(e) => setPrecio(e.target.value)} autoFocus />
              {errors.precioVentaBsT && <small className="field-error">{errors.precioVentaBsT}</small>}
            </label>
            <Button type="submit" disabled={guardando}>Guardar</Button>
            <Button variant="secondary" type="button" onClick={() => setEditandoPrecio(false)}>Cancelar</Button>
          </>
        ) : (
          <>
            <span>Precio de venta: <strong>{costo.precioVentaBsT === null ? 'sin cargar' : `Bs ${bs2.format(costo.precioVentaBsT)}/t`}</strong></span>
            <Button variant="secondary" type="button" onClick={() => { setPrecio(costo.precioVentaBsT?.toString() ?? ''); setEditandoPrecio(true); }}>
              {costo.precioVentaBsT === null ? 'Cargar precio' : 'Cambiar'}
            </Button>
          </>
        )}
      </form>

      {desglose.length > 0 && (
        <>
          <h4 className="ficha-seccion">¿En qué se fue la plata?</h4>
          <Barras filas={desglose} nombre="Costo por insumo y tipo de gasto" />
        </>
      )}

      <form onSubmit={guardarPlan} noValidate>
        <div className="barra-resultados">
          <h4 className="ficha-seccion">Presupuesto contra lo real</h4>
          {plan === null ? (
            <Button variant="secondary" size="sm" type="button" onClick={() => setPlan(Object.fromEntries(
              costo.presupuesto.map((l) => [l.rubro, l.presupuestoBs?.toString() ?? ''])))}>
              {costo.presupuesto.some((l) => l.presupuestoBs !== null) ? 'Editar presupuesto' : 'Cargar presupuesto'}
            </Button>
          ) : (
            <div className="acciones">
              <Button variant="secondary" size="sm" type="button" onClick={() => setPlan(null)}>Cancelar</Button>
              <Button size="sm" type="submit" disabled={guardando}>Guardar</Button>
            </div>
          )}
        </div>
        <div className="table-responsive">
          <table className="data-table tabla-compacta">
            <thead><tr><th>Rubro</th><th className="num">Presupuesto</th><th className="num">Real</th><th className="num">Diferencia</th></tr></thead>
            <tbody>
              {costo.presupuesto.map((l) => {
                const dif = l.presupuestoBs === null ? null : l.presupuestoBs - l.realBs;
                return (
                  <tr key={l.rubro}>
                    <td>{NOMBRE_RUBRO[l.rubro]}</td>
                    <td className="num">{plan ? (
                      <input className="input-num" type="number" step="0.01" min="0" aria-label={`Presupuesto ${NOMBRE_RUBRO[l.rubro]}`}
                        value={plan[l.rubro] ?? ''} onChange={(e) => setPlan({ ...plan, [l.rubro]: e.target.value })} />
                    ) : montoBs(l.presupuestoBs)}</td>
                    <td className="num">{montoBs(l.realBs)}</td>
                    <td className={`num ${dif !== null && dif < 0 ? 'texto-alerta' : ''}`}>
                      {dif === null ? '—' : dif < 0 ? `se pasó ${montoBs(-dif)}` : `sobra ${montoBs(dif)}`}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </form>

      {(costo.maquinariaPropiaBs > 0 || costo.jornalesBs > 0 || costo.contratistasBs > 0) && (
        <p className="muted">
          Incluye de otros módulos: maquinaria propia {montoBs(costo.maquinariaPropiaBs)} · jornales {montoBs(costo.jornalesBs)} · contratistas {montoBs(costo.contratistasBs)}.
        </p>
      )}

      <h4 className="ficha-seccion">Otros gastos (fuera del almacén)</h4>
      {costo.gastos.length > 0 && (
        <div className="table-responsive">
          <table className="data-table">
            <thead><tr><th>Fecha</th><th>Concepto</th><th className="num">Monto</th><th /></tr></thead>
            <tbody>
              {costo.gastos.map((g) => (
                <tr key={g.id}>
                  <td>{formatFecha(g.fecha)}</td>
                  <td>{g.concepto}<br /><small className="muted">{NOMBRE_GASTO[g.categoria]}</small></td>
                  <td className="num">Bs {bs2.format(g.montoBs)}</td>
                  <td><Button variant="ghost" size="sm" type="button" onClick={() => setBorrar(g)} aria-label={`Eliminar ${g.concepto}`}>Quitar</Button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <form className="form-grid" onSubmit={agregarGasto} noValidate>
        <label>
          Tipo
          <select value={categoria} onChange={(e) => setCategoria(e.target.value as CategoriaGasto)}>
            {(Object.keys(NOMBRE_GASTO) as CategoriaGasto[]).map((c) => <option key={c} value={c}>{NOMBRE_GASTO[c]}</option>)}
          </select>
        </label>
        <label>
          Concepto
          <input value={concepto} onChange={(e) => setConcepto(e.target.value)} maxLength={120} placeholder="Ej.: cosecha con contratista" />
          {errors.concepto && <small className="field-error">{errors.concepto}</small>}
        </label>
        <label>
          Monto (Bs)
          <input type="number" step="0.01" min="0" value={monto} onChange={(e) => setMonto(e.target.value)} />
          {errors.montoBs && <small className="field-error">{errors.montoBs}</small>}
        </label>
        <label>
          Fecha
          <input type="date" value={fecha} max={hoyISO()} onChange={(e) => setFecha(e.target.value)} />
          {errors.fecha && <small className="field-error">{errors.fecha}</small>}
        </label>
        <div className="form-actions">
          <Button type="submit" disabled={guardando}>{guardando ? 'Guardando...' : 'Agregar gasto'}</Button>
        </div>
      </form>
      {apiError && <div className="form-error">{apiError}</div>}

      <ConfirmDialog
        open={borrar !== null}
        title="Quitar gasto"
        message={borrar ? `¿Quitar "${borrar.concepto}" (Bs ${bs2.format(borrar.montoBs)})?` : ''}
        confirmLabel="Quitar"
        loading={guardando}
        onConfirm={confirmarBorrado}
        onCancel={() => setBorrar(null)}
      />
    </div>
  );
}

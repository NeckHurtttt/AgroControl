import { useState, type FormEvent } from 'react';
import Button from '../../components/ui/Button';
import { useCarga } from '../../hooks/useCarga';
import { formatCantidad, formatFecha } from '../../utils/formato';
import type { Insumo } from '../insumos/models/Insumo';
import { almacenService, TIPOS_ALMACEN, type TipoAlmacen } from './almacenService';

const cargar = async (signal: AbortSignal) => {
  const [almacenes, stock, lotes] = await Promise.all([
    almacenService.almacenes(signal), almacenService.stock(signal), almacenService.lotesPorVencer(signal),
  ]);
  return { almacenes, stock, lotes };
};

// Dónde está cada cosa: galpón, tanque de diésel, depósito en la ciudad. Traspasos y lotes por vencer.
export default function AlmacenesPanel({ insumos, puedeGestionar, onCambio, onCerrar }: {
  insumos: Insumo[]; puedeGestionar: boolean; onCambio: () => void; onCerrar: () => void;
}) {
  const { datos, error, recargar } = useCarga(cargar, { almacenes: [], stock: [], lotes: [] } as Awaited<ReturnType<typeof cargar>>);
  const [nuevo, setNuevo] = useState({ nombre: '', tipo: 'TANQUE' as TipoAlmacen });
  const [t, setT] = useState({ insumoId: '', desdeId: '', hastaId: '', cantidad: '' });
  const [mensaje, setMensaje] = useState('');
  const [fallo, setFallo] = useState('');

  const activos = datos.almacenes.filter((a) => a.activo);
  const hayEn = (insumoId: number, almacenId: number) =>
    datos.stock.find((s) => s.insumoId === insumoId && s.almacenId === almacenId)?.cantidad ?? 0;
  const insumoT = insumos.find((i) => i.id === Number(t.insumoId));

  const accion = async (e: FormEvent, fn: () => Promise<unknown>, ok: string) => {
    e.preventDefault();
    setMensaje(''); setFallo('');
    try {
      await fn();
      setMensaje(ok);
      recargar();
      onCambio();
    } catch (err) {
      setFallo(err instanceof Error ? err.message : 'No se pudo guardar');
    }
  };

  // Tabla insumo × almacén
  const porInsumo = new Map<number, { nombre: string; unidad: string; cantidades: Record<number, number> }>();
  datos.stock.forEach((s) => {
    const fila = porInsumo.get(s.insumoId) ?? { nombre: s.insumo, unidad: s.unidadMedida, cantidades: {} };
    fila.cantidades[s.almacenId] = s.cantidad;
    porInsumo.set(s.insumoId, fila);
  });

  return (
    <div className="entity-form">
      <h3 className="panel-title">Almacenes</h3>
      {error && <div className="form-error">{error}</div>}

      {datos.lotes.length > 0 && (
        <div className="aviso-lotes" role="status">
          <strong>Lotes por vencer (60 días)</strong>
          <ul>
            {datos.lotes.map((l) => (
              <li key={l.id} className={l.diasParaVencer < 0 ? 'texto-alerta' : ''}>
                {l.insumo}{l.codigo ? ` · lote ${l.codigo}` : ''}{l.almacen ? ` · ${l.almacen}` : ''} — {l.diasParaVencer < 0
                  ? `venció el ${formatFecha(l.vencimiento)}` : `vence el ${formatFecha(l.vencimiento)} (${l.diasParaVencer} días)`}
                {' '}· entraron {formatCantidad(l.cantidad, l.unidadMedida)}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="table-responsive">
        <table className="data-table tabla-compacta">
          <thead><tr><th>Insumo</th>{activos.map((a) => <th key={a.id} className="num">{a.nombre}</th>)}</tr></thead>
          <tbody>
            {[...porInsumo.entries()].map(([id, fila]) => (
              <tr key={id}><td>{fila.nombre}</td>{activos.map((a) => (
                <td key={a.id} className="num">{fila.cantidades[a.id] ? formatCantidad(fila.cantidades[a.id], fila.unidad) : '—'}</td>
              ))}</tr>
            ))}
          </tbody>
        </table>
      </div>

      {puedeGestionar && (
        <div className="almacen-forms">
          <form onSubmit={(e) => accion(e, () => almacenService.traspasar({
            insumoId: Number(t.insumoId), desdeId: Number(t.desdeId), hastaId: Number(t.hastaId), cantidad: Number(t.cantidad),
          }), 'Traspaso registrado.')} noValidate>
            <h4 className="ficha-seccion">Traspasar</h4>
            <div className="form-grid">
              <label>Insumo<select value={t.insumoId} onChange={(e) => setT({ ...t, insumoId: e.target.value })}>
                <option value="">Elija</option>
                {insumos.filter((i) => i.stockActual > 0).map((i) => <option key={i.id} value={i.id}>{i.nombre}</option>)}
              </select></label>
              <label>Desde<select value={t.desdeId} onChange={(e) => setT({ ...t, desdeId: e.target.value })}>
                <option value="">Elija</option>
                {activos.map((a) => <option key={a.id} value={a.id}>{a.nombre}{insumoT ? ` (hay ${hayEn(insumoT.id, a.id)})` : ''}</option>)}
              </select></label>
              <label>Hacia<select value={t.hastaId} onChange={(e) => setT({ ...t, hastaId: e.target.value })}>
                <option value="">Elija</option>
                {activos.filter((a) => String(a.id) !== t.desdeId).map((a) => <option key={a.id} value={a.id}>{a.nombre}</option>)}
              </select></label>
              <label>Cantidad{insumoT ? ` (${insumoT.unidadMedida})` : ''}<input type="number" step="0.01" min="0" value={t.cantidad} onChange={(e) => setT({ ...t, cantidad: e.target.value })} /></label>
            </div>
            <div className="form-actions"><Button type="submit" disabled={!t.insumoId || !t.desdeId || !t.hastaId || !(Number(t.cantidad) > 0)}>Traspasar</Button></div>
          </form>
          <form onSubmit={(e) => accion(e, () => almacenService.crear(nuevo.nombre, nuevo.tipo), `Almacén "${nuevo.nombre}" creado.`)} noValidate>
            <h4 className="ficha-seccion">Nuevo almacén</h4>
            <div className="form-grid">
              <label>Nombre<input value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} placeholder="Tanque 5.000 L" maxLength={80} /></label>
              <label>Tipo<select value={nuevo.tipo} onChange={(e) => setNuevo({ ...nuevo, tipo: e.target.value as TipoAlmacen })}>
                {Object.entries(TIPOS_ALMACEN).map(([v, n]) => <option key={v} value={v}>{n}</option>)}
              </select></label>
            </div>
            <div className="form-actions"><Button type="submit" variant="secondary" disabled={!nuevo.nombre.trim()}>Crear almacén</Button></div>
          </form>
        </div>
      )}
      {mensaje && <div className="form-success">{mensaje}</div>}
      {fallo && <div className="form-error">{fallo}</div>}
      <div className="form-actions"><Button variant="secondary" type="button" onClick={onCerrar}>Cerrar</Button></div>
    </div>
  );
}

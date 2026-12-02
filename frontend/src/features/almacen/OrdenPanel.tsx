import { useEffect, useRef, useState } from 'react';
import Button from '../../components/ui/Button';
import { useCarga } from '../../hooks/useCarga';
import { formatCantidad, formatFecha } from '../../utils/formato';
import { almacenService, type Orden, type Receta } from './almacenService';

// Orden de trabajo: el jefe elige receta, hectáreas e instrucciones; el operario aplica (descuenta stock) y firma.
export default function OrdenPanel({ laborId, puedeEditar, puedeEjecutar, nombreUsuario, onCambio, onCerrar }: {
  laborId: number; puedeEditar: boolean; puedeEjecutar: boolean; nombreUsuario: string; onCambio: () => void; onCerrar: () => void;
}) {
  const { datos, error, setDatos } = useCarga(async (signal) => {
    const [orden, recetas] = await Promise.all([almacenService.orden(laborId, signal), almacenService.recetas(signal)]);
    return { orden, recetas };
  }, null as { orden: Orden; recetas: Receta[] } | null, laborId);
  const [form, setForm] = useState<{ recetaId: string; hectareas: string; instrucciones: string } | null>(null);
  const [firmante, setFirmante] = useState(nombreUsuario);
  const [fallo, setFallo] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [firma, setFirma] = useState<string | null>(null);

  const o = datos?.orden;
  useEffect(() => {
    if (o?.firmada) almacenService.verFirma(laborId).then((r) => setFirma(r.firma)).catch(() => setFirma(null));
  }, [o?.firmada, laborId]);

  const actualizar = async (fn: () => Promise<Orden>) => {
    setFallo('');
    setOcupado(true);
    try {
      const orden = await fn();
      setDatos((prev) => (prev ? { ...prev, orden } : prev));
      onCambio();
      return true;
    } catch (err) {
      setFallo(err instanceof Error ? err.message : 'No se pudo guardar');
      return false;
    } finally {
      setOcupado(false);
    }
  };

  if (error) return <div className="entity-form"><div className="form-error">{error}</div></div>;
  if (!datos || !o) return <div className="entity-form"><p className="muted">Cargando orden...</p></div>;
  const cerrada = o.cerradaEn !== null;
  const falta = o.lineas.filter((l) => l.cantidad !== null && l.cantidad > l.stock);

  return (
    <div className="entity-form orden-trabajo">
      <div className="barra-resultados">
        <h3 className="panel-title">Orden de trabajo · {o.tipoLabor.replace(/_/g, ' ')}</h3>
        <Button variant="secondary" size="sm" type="button" onClick={() => window.print()}>Imprimir</Button>
      </div>
      <p><strong>{o.parcela}</strong> · fecha plan {formatFecha(o.fechaPlan)} · {o.hectareas !== null ? `${o.hectareas} ha` : 'sin hectáreas'}</p>

      {form ? (
        <form className="form-grid no-imprimir" onSubmit={async (e) => {
          e.preventDefault();
          const ok = await actualizar(() => almacenService.guardarOrden(laborId, {
            recetaId: form.recetaId ? Number(form.recetaId) : null,
            hectareas: form.hectareas ? Number(form.hectareas) : null,
            instrucciones: form.instrucciones || null,
          }));
          if (ok) setForm(null);
        }}>
          <label>Receta<select value={form.recetaId} onChange={(e) => setForm({ ...form, recetaId: e.target.value })} disabled={o.recetaAplicada}>
            <option value="">Sin receta</option>
            {datos.recetas.filter((r) => r.activa).map((r) => <option key={r.id} value={r.id}>{r.nombre}</option>)}
          </select></label>
          <label>Hectáreas<input type="number" step="0.01" min="0" value={form.hectareas} onChange={(e) => setForm({ ...form, hectareas: e.target.value })} /></label>
          <label className="span-2">Instrucciones<textarea rows={3} maxLength={1000} value={form.instrucciones}
            onChange={(e) => setForm({ ...form, instrucciones: e.target.value })} placeholder="Viento menor a 15 km/h, boquillas abanico, 120 L/ha de caldo..." /></label>
          <div className="form-actions span-2">
            <Button variant="secondary" type="button" onClick={() => setForm(null)}>Cancelar</Button>
            <Button type="submit" disabled={ocupado}>Guardar orden</Button>
          </div>
        </form>
      ) : (
        <>
          {o.receta && <p>Receta: <strong>{o.receta}</strong>{o.recetaAplicada && <span className="status-badge status-active"> aplicada</span>}</p>}
          {o.lineas.length > 0 && (
            <div className="table-responsive">
              <table className="data-table tabla-compacta">
                <thead><tr><th>Insumo</th><th className="num">Dosis/ha</th><th className="num">Total a llevar</th><th className="num">En almacén</th></tr></thead>
                <tbody>{o.lineas.map((l) => (
                  <tr key={l.insumoId}>
                    <td>{l.insumo}</td>
                    <td className="num">{formatCantidad(l.dosisPorHa, l.unidadMedida)}</td>
                    <td className="num"><strong>{l.cantidad === null ? '—' : formatCantidad(l.cantidad, l.unidadMedida)}</strong></td>
                    <td className={`num ${l.cantidad !== null && l.cantidad > l.stock ? 'texto-alerta' : ''}`}>{formatCantidad(l.stock, l.unidadMedida)}</td>
                  </tr>))}</tbody>
              </table>
            </div>
          )}
          {o.instrucciones && <p className="orden-instrucciones">{o.instrucciones}</p>}
          {!o.receta && !o.instrucciones && <p className="muted">La orden todavía no tiene receta ni instrucciones.</p>}
          {puedeEditar && !cerrada && (
            <Button variant="secondary" size="sm" type="button" className="no-imprimir" onClick={() => setForm({
              recetaId: o.recetaId?.toString() ?? '', hectareas: o.hectareas?.toString() ?? '', instrucciones: o.instrucciones ?? '' })}>
              Editar orden
            </Button>
          )}
        </>
      )}

      {puedeEjecutar && o.recetaId !== null && !o.recetaAplicada && !form && (
        <div className="no-imprimir">
          {falta.length > 0 && <p className="form-error">No alcanza: {falta.map((l) => l.insumo).join(', ')}.</p>}
          <Button type="button" disabled={ocupado || falta.length > 0 || o.hectareas === null}
            onClick={() => actualizar(() => almacenService.aplicarReceta(laborId))}>
            Aplicar receta (descuenta del almacén)
          </Button>
        </div>
      )}

      <div className="orden-firma">
        <h4 className="ficha-seccion">Conformidad</h4>
        {cerrada ? (
          <p>Firmada por <strong>{o.firmadoPor}</strong> el {new Date(o.cerradaEn as string).toLocaleString('es-BO')}
            {firma && <img src={firma} alt={`Firma de ${o.firmadoPor}`} className="firma-imagen" />}</p>
        ) : puedeEjecutar ? (
          <PadFirma nombre={firmante} onNombre={setFirmante} ocupado={ocupado}
            onFirmar={(png) => actualizar(() => almacenService.firmar(laborId, png, firmante))} />
        ) : <p className="muted">Pendiente de firma del operario.</p>}
      </div>

      {fallo && <div className="form-error">{fallo}</div>}
      <div className="form-actions no-imprimir"><Button variant="secondary" type="button" onClick={onCerrar}>Cerrar</Button></div>
    </div>
  );
}

// Firma con el dedo o el mouse sobre un canvas; se manda como PNG.
function PadFirma({ nombre, onNombre, ocupado, onFirmar }: { nombre: string; onNombre: (v: string) => void; ocupado: boolean; onFirmar: (png: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const dibujando = useRef(false);
  const [trazos, setTrazos] = useState(0);

  const punto = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * e.currentTarget.width, y: ((e.clientY - r.top) / r.height) * e.currentTarget.height };
  };
  const ctx = () => {
    const c = canvas.current?.getContext('2d');
    if (c) { c.lineWidth = 2.5; c.lineCap = 'round'; c.strokeStyle = '#1f2937'; }
    return c;
  };

  return (
    <div className="pad-firma">
      <canvas ref={canvas} width={600} height={180} aria-label="Firme aquí"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); dibujando.current = true; const p = punto(e); ctx()?.beginPath(); ctx()?.moveTo(p.x, p.y); }}
        onPointerMove={(e) => { if (!dibujando.current) return; const p = punto(e); const c = ctx(); c?.lineTo(p.x, p.y); c?.stroke(); }}
        onPointerUp={() => { dibujando.current = false; setTrazos((n) => n + 1); }}
      />
      <div className="form-grid">
        <label>Nombre de quien firma<input value={nombre} onChange={(e) => onNombre(e.target.value)} maxLength={100} /></label>
      </div>
      <div className="form-actions">
        <Button variant="secondary" type="button" onClick={() => { const c = canvas.current; c?.getContext('2d')?.clearRect(0, 0, c.width, c.height); setTrazos(0); }}>Borrar</Button>
        <Button type="button" disabled={ocupado || trazos === 0 || !nombre.trim()} onClick={() => canvas.current && onFirmar(canvas.current.toDataURL('image/png'))}>
          Firmar y cerrar orden
        </Button>
      </div>
    </div>
  );
}

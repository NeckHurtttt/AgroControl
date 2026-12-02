import { useState, type FormEvent } from 'react';
import Button from '../../components/ui/Button';
import { useCarga } from '../../hooks/useCarga';
import { formatCantidad } from '../../utils/formato';
import type { Insumo } from '../insumos/models/Insumo';
import { almacenService, type Receta } from './almacenService';
import { TIPOS_LABOR } from '../labores/models/Labor';


// Recetas: dosis por hectárea de cada insumo. Se eligen en la orden de trabajo y descuentan solas.
export default function RecetasPanel({ insumos, onCerrar }: { insumos: Insumo[]; onCerrar: () => void }) {
  const { datos: recetas, recargar } = useCarga((signal) => almacenService.recetas(signal), [] as Receta[]);
  const [editando, setEditando] = useState<{ id: number | null; nombre: string; tipoLabor: string; notas: string; filas: { insumoId: string; dosis: string }[] } | null>(null);
  const [fallo, setFallo] = useState('');

  const nueva = () => setEditando({ id: null, nombre: '', tipoLabor: 'FUMIGACION', notas: '', filas: [{ insumoId: '', dosis: '' }] });
  const editar = (r: Receta) => setEditando({
    id: r.id, nombre: r.nombre, tipoLabor: r.tipoLabor ?? '', notas: r.notas ?? '',
    filas: r.items.map((i) => ({ insumoId: String(i.insumoId), dosis: String(i.dosisPorHa) })),
  });

  const guardar = async (e: FormEvent) => {
    e.preventDefault();
    if (!editando) return;
    const dosis: Record<number, number> = {};
    editando.filas.forEach((f) => { if (f.insumoId && Number(f.dosis) > 0) dosis[Number(f.insumoId)] = Number(f.dosis); });
    if (!editando.nombre.trim() || Object.keys(dosis).length === 0) { setFallo('Ponga un nombre y al menos un insumo con dosis.'); return; }
    try {
      await almacenService.guardarReceta(editando.id, { nombre: editando.nombre, tipoLabor: editando.tipoLabor || null, notas: editando.notas || null, dosis });
      setEditando(null); setFallo(''); recargar();
    } catch (err) {
      setFallo(err instanceof Error ? err.message : 'No se pudo guardar');
    }
  };

  return (
    <div className="entity-form">
      <div className="barra-resultados">
        <h3 className="panel-title">Recetas de aplicación</h3>
        {!editando && <Button size="sm" type="button" onClick={nueva}>Nueva receta</Button>}
      </div>
      {editando ? (
        <form onSubmit={guardar} noValidate>
          <div className="form-grid">
            <label>Nombre<input value={editando.nombre} onChange={(e) => setEditando({ ...editando, nombre: e.target.value })} placeholder="Barbecho químico soya" maxLength={100} /></label>
            <label>Para labores de<select value={editando.tipoLabor} onChange={(e) => setEditando({ ...editando, tipoLabor: e.target.value })}>
              <option value="">Cualquiera</option>{TIPOS_LABOR.map((t) => <option key={t} value={t}>{t.replace(/_/g, ' ')}</option>)}
            </select></label>
          </div>
          {editando.filas.map((f, i) => {
            const ins = insumos.find((x) => x.id === Number(f.insumoId));
            const set = (cambio: Partial<typeof f>) => setEditando({ ...editando, filas: editando.filas.map((g, j) => (j === i ? { ...g, ...cambio } : g)) });
            return (
              <div className="form-grid" key={i}>
                <label>Insumo<select value={f.insumoId} onChange={(e) => set({ insumoId: e.target.value })}>
                  <option value="">Elija</option>{insumos.map((x) => <option key={x.id} value={x.id}>{x.nombre}</option>)}
                </select></label>
                <label>Dosis por ha{ins ? ` (${ins.unidadMedida})` : ''}<input type="number" step="0.0001" min="0" value={f.dosis} onChange={(e) => set({ dosis: e.target.value })} /></label>
              </div>
            );
          })}
          <Button variant="ghost" size="sm" type="button" onClick={() => setEditando({ ...editando, filas: [...editando.filas, { insumoId: '', dosis: '' }] })}>+ Otro insumo</Button>
          <label>Notas<input value={editando.notas} onChange={(e) => setEditando({ ...editando, notas: e.target.value })} maxLength={300} /></label>
          {fallo && <div className="form-error">{fallo}</div>}
          <div className="form-actions">
            <Button variant="secondary" type="button" onClick={() => setEditando(null)}>Cancelar</Button>
            <Button type="submit">Guardar receta</Button>
          </div>
        </form>
      ) : recetas.length === 0 ? <p className="muted">Todavía no hay recetas.</p> : (
        <ul className="lista-recetas">
          {recetas.map((r) => (
            <li key={r.id}>
              <div><strong>{r.nombre}</strong>{r.tipoLabor && <small className="muted"> · {r.tipoLabor.replace(/_/g, ' ')}</small>}
                <br /><small className="muted">{r.items.map((i) => `${i.insumo} ${formatCantidad(i.dosisPorHa, `${i.unidadMedida}/ha`)}`).join(' · ')}</small></div>
              <Button variant="secondary" size="sm" type="button" onClick={() => editar(r)}>Editar</Button>
            </li>
          ))}
        </ul>
      )}
      <div className="form-actions"><Button variant="secondary" type="button" onClick={onCerrar}>Cerrar</Button></div>
    </div>
  );
}

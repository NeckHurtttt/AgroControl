import { useState, type FormEvent } from 'react';
import { ApiError } from '../../../api/apiClient';
import PageHeading from '../../../components/common/PageHeading';
import StatsGrid from '../../../components/common/StatsGrid';
import Button from '../../../components/ui/Button';
import EmptyState from '../../../components/ui/EmptyState';
import { useCarga } from '../../../hooks/useCarga';
import { formatFecha, hoyISO } from '../../../utils/formato';
import { useAuth } from '../../auth/context/useAuth';
import { insumoService } from '../../insumos/services/insumoService';
import { almacenService } from '../../almacen/almacenService';
import { bs, operacionService, TIPOS_MAQUINA, type Maquina, type TipoMaquina } from '../operacionService';

type Panel = { tipo: 'nueva' } | { tipo: 'uso' | 'mant' | 'historial'; maquina: Maquina } | null;

const ESTADO: Record<Maquina['estadoMantenimiento'], { texto: string; clase: string }> = {
  OK: { texto: 'Al día', clase: 'status-badge status-active' },
  PRONTO: { texto: 'Toca pronto', clase: 'status-badge status-neutral' },
  VENCIDO: { texto: 'Vencido', clase: 'status-badge status-inactive' },
};

const cargar = async (signal: AbortSignal) => {
  const [maquinas, campanas, insumos, almacenes] = await Promise.all([
    operacionService.maquinas(signal), operacionService.campanas(signal), insumoService.listar(signal), almacenService.almacenes(signal),
  ]);
  return { maquinas, campanas, combustibles: insumos.filter((i) => i.categoria === 'COMBUSTIBLE'), almacenes: almacenes.filter((a) => a.activo) };
};

// Tractores, cosechadoras y camiones: horas, diésel y cuándo les toca el service.
export default function MaquinariaPage() {
  const { puede } = useAuth();
  const gestionar = puede('maquinaria.gestionar');
  const cargarHoras = puede('maquinaria.cargarHoras');
  const { datos, loading, error, recargar } = useCarga(cargar, { maquinas: [], campanas: [], combustibles: [], almacenes: [] } as Awaited<ReturnType<typeof cargar>>);
  const [panel, setPanel] = useState<Panel>(null);

  const activas = datos.maquinas.filter((m) => m.activa);
  const vencidas = activas.filter((m) => m.estadoMantenimiento === 'VENCIDO').length;
  const pronto = activas.filter((m) => m.estadoMantenimiento === 'PRONTO').length;

  return (
    <section className="feature-page">
      <PageHeading
        eyebrow="CAMPO"
        titulo="Maquinaria"
        descripcion="Horas, diésel y mantenimiento de cada máquina. Lo que trabaja en una campaña se suma a su costo."
        accion={gestionar && <Button onClick={() => setPanel({ tipo: 'nueva' })}>Nueva máquina</Button>}
      />
      <StatsGrid stats={[
        { etiqueta: 'Máquinas activas', valor: activas.length },
        { etiqueta: 'Mantenimiento vencido', valor: vencidas },
        { etiqueta: 'Mantenimiento pronto', valor: pronto },
      ]} />

      {panel?.tipo === 'nueva' && <MaquinaForm onListo={() => { setPanel(null); recargar(); }} onCerrar={() => setPanel(null)} />}
      {panel?.tipo === 'uso' && (
        <UsoForm maquina={panel.maquina} campanas={datos.campanas} combustibles={datos.combustibles} almacenes={datos.almacenes}
          onListo={() => { setPanel(null); recargar(); }} onCerrar={() => setPanel(null)} />
      )}
      {panel?.tipo === 'mant' && <MantForm maquina={panel.maquina} onListo={() => { setPanel(null); recargar(); }} onCerrar={() => setPanel(null)} />}
      {panel?.tipo === 'historial' && <HistorialPanel maquina={panel.maquina} onCerrar={() => setPanel(null)} />}

      {loading && datos.maquinas.length === 0 && <div className="state-card">Cargando máquinas...</div>}
      {error && <div className="state-card error">{error}</div>}
      {!loading && datos.maquinas.length === 0 && <EmptyState title="Todavía no hay máquinas cargadas." />}
      {datos.maquinas.length > 0 && (
        <div className="table-card">
          <div className="table-responsive">
            <table className="data-table">
              <thead><tr><th>Máquina</th><th className="num">Horómetro</th><th>Mantenimiento</th><th className="num">Costo/hora</th><th>Acciones</th></tr></thead>
              <tbody>
                {datos.maquinas.map((m) => (
                  <tr key={m.id} className={m.activa ? '' : 'fila-inactiva'}>
                    <td>
                      <strong>{m.nombre}</strong><br />
                      <small className="muted">{TIPOS_MAQUINA[m.tipo]}{m.marca ? ` · ${m.marca}` : ''}{m.modelo ? ` ${m.modelo}` : ''}{m.anio ? ` · ${m.anio}` : ''}{m.activa ? '' : ' · dada de baja'}</small>
                    </td>
                    <td className="num">{m.horometro.toLocaleString('es-BO')} h</td>
                    <td>
                      <span className={ESTADO[m.estadoMantenimiento].clase}>{ESTADO[m.estadoMantenimiento].texto}</span><br />
                      <small className="muted">
                        {m.horasParaMantenimiento > 0 ? `faltan ${m.horasParaMantenimiento.toLocaleString('es-BO')} h` : `atrasado ${(-m.horasParaMantenimiento).toLocaleString('es-BO')} h`} (a las {m.proximoMantenimiento.toLocaleString('es-BO')} h)
                      </small>
                    </td>
                    <td className="num">{bs(m.costoHoraBs)}</td>
                    <td className="acciones">
                      {cargarHoras && m.activa && <Button size="sm" variant="secondary" onClick={() => setPanel({ tipo: 'uso', maquina: m })}>Cargar horas</Button>}
                      {gestionar && <Button size="sm" variant="secondary" onClick={() => setPanel({ tipo: 'mant', maquina: m })}>Mantenimiento</Button>}
                      <Button size="sm" variant="ghost" onClick={() => setPanel({ tipo: 'historial', maquina: m })}>Historial</Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}

function useEnvio(onListo: () => void) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const enviar = async (accion: () => Promise<unknown>) => {
    try {
      setEnviando(true);
      setError('');
      setErrors({});
      await accion();
      onListo();
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.campos);
      setError(err instanceof Error ? err.message : 'No se pudo guardar');
    } finally {
      setEnviando(false);
    }
  };
  return { errors, error, enviando, enviar };
}

const num = (v: string) => (v.trim() === '' ? null : Number(v));

function MaquinaForm({ onListo, onCerrar }: { onListo: () => void; onCerrar: () => void }) {
  const [f, setF] = useState({ nombre: '', tipo: 'TRACTOR' as TipoMaquina, marca: '', modelo: '', anio: '', horometro: '', costoHoraBs: '', intervaloMantHoras: '250' });
  const { errors, error, enviando, enviar } = useEnvio(onListo);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const guardar = (e: FormEvent) => {
    e.preventDefault();
    enviar(() => operacionService.crearMaquina({
      nombre: f.nombre, tipo: f.tipo, marca: f.marca || null, modelo: f.modelo || null, anio: num(f.anio),
      horometro: num(f.horometro) ?? 0, costoHoraBs: num(f.costoHoraBs), intervaloMantHoras: num(f.intervaloMantHoras) ?? 250,
    }));
  };
  return (
    <form className="entity-form" onSubmit={guardar} noValidate>
      <h3 className="panel-title">Nueva máquina</h3>
      <div className="form-grid">
        <label>Nombre<input value={f.nombre} onChange={set('nombre')} placeholder="Ej.: Tractor 1" maxLength={80} />{errors.nombre && <small className="field-error">{errors.nombre}</small>}</label>
        <label>Tipo<select value={f.tipo} onChange={set('tipo')}>{Object.entries(TIPOS_MAQUINA).map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
        <label>Marca<input value={f.marca} onChange={set('marca')} maxLength={60} /></label>
        <label>Modelo<input value={f.modelo} onChange={set('modelo')} maxLength={60} /></label>
        <label>Año<input type="number" value={f.anio} onChange={set('anio')} /></label>
        <label>Horómetro actual (h)<input type="number" step="0.1" min="0" value={f.horometro} onChange={set('horometro')} /></label>
        <label>Costo por hora sin diésel (Bs, opcional)<input type="number" step="0.01" min="0" value={f.costoHoraBs} onChange={set('costoHoraBs')} /><small className="muted">Desgaste, operador y depreciación. Va al costo de la campaña.</small></label>
        <label>Mantenimiento cada (h)<input type="number" step="1" min="1" value={f.intervaloMantHoras} onChange={set('intervaloMantHoras')} /></label>
      </div>
      {error && <div className="form-error">{error}</div>}
      <div className="form-actions">
        <Button variant="secondary" type="button" onClick={onCerrar}>Cerrar</Button>
        <Button type="submit" disabled={enviando}>{enviando ? 'Guardando...' : 'Guardar máquina'}</Button>
      </div>
    </form>
  );
}

function UsoForm({ maquina, campanas, combustibles, almacenes, onListo, onCerrar }: {
  maquina: Maquina; campanas: { id: number; etiqueta: string }[]; combustibles: { id: number; nombre: string; stockActual: number; unidadMedida: string }[];
  almacenes: { id: number; nombre: string; tipo: string; principal: boolean }[];
  onListo: () => void; onCerrar: () => void;
}) {
  const [f, setF] = useState({ campanaId: '', fecha: hoyISO(), horas: '', hectareas: '', dieselL: '', insumoDieselId: combustibles[0]?.id.toString() ?? '', tarea: '', operador: '',
    almacenId: almacenes.find((a) => a.tipo === 'TANQUE')?.id.toString() ?? '' });
  const { errors, error, enviando, enviar } = useEnvio(onListo);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const litrosHa = num(f.dieselL) && num(f.hectareas) ? (Number(f.dieselL) / Number(f.hectareas)).toFixed(1) : null;
  const guardar = (e: FormEvent) => {
    e.preventDefault();
    enviar(() => operacionService.registrarUso(maquina.id, {
      campanaId: num(f.campanaId), fecha: f.fecha, horas: num(f.horas), hectareas: num(f.hectareas), dieselL: num(f.dieselL),
      insumoDieselId: num(f.dieselL) ? num(f.insumoDieselId) : null,
      almacenId: num(f.dieselL) && num(f.insumoDieselId) ? num(f.almacenId) : null, tarea: f.tarea || null, operador: f.operador || null,
    }));
  };
  return (
    <form className="entity-form" onSubmit={guardar} noValidate>
      <h3 className="panel-title">Cargar horas · {maquina.nombre}</h3>
      <div className="form-grid">
        <label>Horas trabajadas<input type="number" step="0.1" min="0" value={f.horas} onChange={set('horas')} autoFocus />
          {errors.horas && <small className="field-error">{errors.horas}</small>}
          {num(f.horas) && <small className="muted">Horómetro: {maquina.horometro} → {(maquina.horometro + Number(f.horas)).toFixed(1)} h</small>}
        </label>
        <label>Fecha<input type="date" max={hoyISO()} value={f.fecha} onChange={set('fecha')} /></label>
        <label>Campaña (opcional)<select value={f.campanaId} onChange={set('campanaId')}><option value="">Sin campaña (mantenimiento, traslado...)</option>{campanas.map((c) => <option key={c.id} value={c.id}>{c.etiqueta}</option>)}</select></label>
        <label>Tarea<input value={f.tarea} onChange={set('tarea')} placeholder="Siembra, fumigación, cosecha..." maxLength={120} /></label>
        <label>Hectáreas trabajadas (opcional)<input type="number" step="0.01" min="0" value={f.hectareas} onChange={set('hectareas')} /></label>
        <label>Diésel cargado (L, opcional)<input type="number" step="0.01" min="0" value={f.dieselL} onChange={set('dieselL')} />
          {litrosHa && <small className="muted">{litrosHa} L/ha</small>}
        </label>
        {num(f.dieselL) && combustibles.length > 0 && (
          <label>Sale del almacén<select value={f.insumoDieselId} onChange={set('insumoDieselId')}>
            <option value="">No, se cargó afuera</option>
            {combustibles.map((c) => <option key={c.id} value={c.id}>{c.nombre} (hay {c.stockActual} {c.unidadMedida})</option>)}
          </select></label>
        )}
        {num(f.dieselL) && num(f.insumoDieselId) && almacenes.length > 1 && (
          <label>Desde<select value={f.almacenId} onChange={set('almacenId')}>
            {almacenes.map((a) => <option key={a.id} value={a.principal ? '' : a.id}>{a.nombre}</option>)}
          </select></label>
        )}
        <label>Operador<input value={f.operador} onChange={set('operador')} maxLength={100} /></label>
      </div>
      {error && <div className="form-error">{error}</div>}
      <div className="form-actions">
        <Button variant="secondary" type="button" onClick={onCerrar}>Cerrar</Button>
        <Button type="submit" disabled={enviando}>{enviando ? 'Guardando...' : 'Guardar horas'}</Button>
      </div>
    </form>
  );
}

function MantForm({ maquina, onListo, onCerrar }: { maquina: Maquina; onListo: () => void; onCerrar: () => void }) {
  const [f, setF] = useState({ fecha: hoyISO(), horometro: maquina.horometro.toString(), tipo: 'PREVENTIVO', descripcion: '', costoBs: '' });
  const { errors, error, enviando, enviar } = useEnvio(onListo);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const guardar = (e: FormEvent) => {
    e.preventDefault();
    enviar(() => operacionService.registrarMantenimiento(maquina.id, {
      fecha: f.fecha, horometro: num(f.horometro), tipo: f.tipo, descripcion: f.descripcion, costoBs: num(f.costoBs),
    }));
  };
  return (
    <form className="entity-form" onSubmit={guardar} noValidate>
      <h3 className="panel-title">Mantenimiento · {maquina.nombre}</h3>
      <div className="form-grid">
        <label>Tipo<select value={f.tipo} onChange={set('tipo')}><option value="PREVENTIVO">Preventivo (reinicia la cuenta)</option><option value="CORRECTIVO">Correctivo (arreglo)</option></select></label>
        <label>Qué se hizo<input value={f.descripcion} onChange={set('descripcion')} placeholder="Cambio de aceite y filtros" maxLength={200} />{errors.descripcion && <small className="field-error">{errors.descripcion}</small>}</label>
        <label>Horómetro<input type="number" step="0.1" min="0" value={f.horometro} onChange={set('horometro')} /></label>
        <label>Fecha<input type="date" max={hoyISO()} value={f.fecha} onChange={set('fecha')} /></label>
        <label>Costo (Bs, opcional)<input type="number" step="0.01" min="0" value={f.costoBs} onChange={set('costoBs')} /></label>
      </div>
      {error && <div className="form-error">{error}</div>}
      <div className="form-actions">
        <Button variant="secondary" type="button" onClick={onCerrar}>Cerrar</Button>
        <Button type="submit" disabled={enviando}>{enviando ? 'Guardando...' : 'Guardar'}</Button>
      </div>
    </form>
  );
}

function HistorialPanel({ maquina, onCerrar }: { maquina: Maquina; onCerrar: () => void }) {
  const { datos: h, loading, error } = useCarga((signal) => operacionService.historial(maquina.id, signal), null as Awaited<ReturnType<typeof operacionService.historial>> | null, maquina.id);
  return (
    <div className="entity-form">
      <h3 className="panel-title">Historial · {maquina.nombre}</h3>
      {loading && <p className="muted">Cargando...</p>}
      {error && <div className="form-error">{error}</div>}
      {h && (
        <>
          <p>
            <strong>{h.resumen.horas} h</strong> trabajadas · <strong>{h.resumen.diesel_l} L</strong> de diésel
            {h.resumen.litros_por_hora !== null && <> · {h.resumen.litros_por_hora} L/h</>}
            {h.resumen.litros_por_ha !== null && <> · {h.resumen.litros_por_ha} L/ha</>}
          </p>
          <div className="table-responsive">
            <table className="data-table tabla-compacta">
              <thead><tr><th>Fecha</th><th>Qué</th><th className="num">Horas / horómetro</th><th className="num">Diésel / costo</th></tr></thead>
              <tbody>
                {[...h.usos.map((u) => ({ k: `u${u.id}`, fecha: u.fecha, que: [u.tarea, u.operador].filter(Boolean).join(' · ') || 'Trabajo', a: `${u.horas} h`, b: u.dieselL ? `${u.dieselL} L` : '—' })),
                  ...h.mantenimientos.map((m) => ({ k: `m${m.id}`, fecha: m.fecha, que: `🔧 ${m.tipo === 'PREVENTIVO' ? 'Preventivo' : 'Correctivo'}: ${m.descripcion}`, a: `${m.horometro} h`, b: bs(m.costoBs) }))]
                  .sort((x, y) => y.fecha.localeCompare(x.fecha))
                  .map((fila) => <tr key={fila.k}><td>{formatFecha(fila.fecha)}</td><td>{fila.que}</td><td className="num">{fila.a}</td><td className="num">{fila.b}</td></tr>)}
              </tbody>
            </table>
          </div>
        </>
      )}
      <div className="form-actions"><Button variant="secondary" type="button" onClick={onCerrar}>Cerrar</Button></div>
    </div>
  );
}

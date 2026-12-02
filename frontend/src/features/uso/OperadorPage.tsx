import { useEffect, useState } from 'react';
import { API_URL } from '../../config/env';
import Button from '../../components/ui/Button';

interface Empresa {
  id: number; nombre: string; plan: string; vigenteHasta: string | null; activa: boolean; creadaEn: string; usuarios: number;
  contacto: string | null; hectareas: number; hectareasContratadas: number | null; notas: string | null; ultimoUso: string | null;
}
const PLANES = ['PRUEBA', 'BASICO', 'PRO', 'COOPERATIVA', 'DEMO'];
interface Uso {
  dias: number;
  totales: { empresas: number; personas: number; personasSemana: number; visitas: number };
  secciones: { seccion: string; visitas: number; personas: number; empresas: number }[];
  porDia: { dia: string; personas: number; visitas: number }[];
}
interface Comentario { id: number; tipo: string; texto: string; pantalla: string | null; creadoEn: string; leido: boolean; empresa: string; persona: string | null; email: string | null }
const TIPO_COMENTARIO: Record<string, string> = { IDEA: 'Idea', PROBLEMA: 'Falla', ME_GUSTA: 'Me gusta' };
type Pestana = 'empresas' | 'uso' | 'comentarios';
const CLAVE = 'agrocontrol.operador';

// Solo para quien opera AgroControl: ver las empresas y activar el plan cuando pagan (QR o transferencia).
export default function OperadorPage() {
  const [token, setToken] = useState(() => { try { return sessionStorage.getItem(CLAVE) ?? ''; } catch { return ''; } });
  const [entrada, setEntrada] = useState('');
  const [empresas, setEmpresas] = useState<Empresa[] | null>(null);
  const [error, setError] = useState('');
  const [pestana, setPestana] = useState<Pestana>('empresas');
  const [uso, setUso] = useState<Uso | null>(null);
  const [comentarios, setComentarios] = useState<Comentario[] | null>(null);

  const pedir = async (ruta: string, init?: RequestInit) => {
    const r = await fetch(`${API_URL}/operador${ruta}`, { ...init, headers: { 'X-Operador-Token': token, 'Content-Type': 'application/json' } });
    if (!r.ok) throw new Error(r.status === 401 ? 'Clave incorrecta' : r.status === 404 ? 'El panel de operador no está activado en este servidor' : `Error ${r.status}`);
    return r.json();
  };

  useEffect(() => {
    if (!token) return;
    let vivo = true;
    pedir('/empresas').then((e) => { if (vivo) { setEmpresas(e as Empresa[]); setError(''); } }).catch((e: Error) => { if (vivo) { setError(e.message); setToken(''); } });
    return () => { vivo = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(() => {
    if (!token || pestana === 'empresas') return;
    let vivo = true;
    const ruta = pestana === 'uso' ? '/uso?dias=30' : '/comentarios';
    pedir(ruta).then((d) => { if (!vivo) return; if (pestana === 'uso') setUso(d as Uso); else setComentarios(d as Comentario[]); })
      .catch((e: Error) => { if (vivo) setError(e.message); });
    return () => { vivo = false; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, pestana]);

  const alternarLeido = async (c: Comentario) => {
    try {
      await pedir(`/comentarios/${c.id}/leido`, { method: 'PUT' });
      setComentarios((lista) => lista?.map((x) => (x.id === c.id ? { ...x, leido: !x.leido } : x)) ?? null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo marcar');
    }
  };

  const cambiar = async (e: Empresa, cambio: Partial<Empresa>) => {
    try {
      await pedir(`/empresas/${e.id}`, { method: 'PUT', body: JSON.stringify({ plan: cambio.plan, vigenteHasta: 'vigenteHasta' in cambio ? cambio.vigenteHasta : e.vigenteHasta, activa: cambio.activa }) });
      setEmpresas((await pedir('/empresas')) as Empresa[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar');
    }
  };

  const sumarMeses = (desde: string | null, meses: number) => {
    const base = desde && desde > new Date().toISOString().slice(0, 10) ? new Date(`${desde}T12:00`) : new Date();
    base.setMonth(base.getMonth() + meses);
    return base.toISOString().slice(0, 10);
  };

  if (!token) {
    return (
      <div className="login-page">
        <form className="login-card" onSubmit={(e) => { e.preventDefault(); try { sessionStorage.setItem(CLAVE, entrada); } catch { /* solo memoria */ } setToken(entrada); }}>
          <h1>Operador</h1>
          <label>Clave de operador<input type="password" value={entrada} onChange={(e) => setEntrada(e.target.value)} autoComplete="off" /></label>
          {error && <div className="form-error">{error}</div>}
          <Button type="submit" disabled={entrada.length < 24}>Entrar</Button>
        </form>
      </div>
    );
  }
  return (
    <section className="feature-page operador">
      <h1>Operador</h1>
      <div className="operador__pestanas" role="tablist">
        {(['empresas', 'uso', 'comentarios'] as Pestana[]).map((p) => (
          <button key={p} type="button" role="tab" aria-selected={pestana === p}
            className={`opinar__tipo${pestana === p ? ' opinar__tipo--activo' : ''}`} onClick={() => setPestana(p)}>
            {p === 'empresas' ? `Empresas (${empresas?.length ?? '…'})` : p === 'uso' ? 'Uso (30 días)' : `Comentarios${comentarios ? ` (${comentarios.filter((c) => !c.leido).length} sin leer)` : ''}`}
          </button>
        ))}
      </div>
      {error && <div className="form-error">{error}</div>}
      {pestana === 'uso' && (uso ? (
        <>
          <div className="operador__cifras">
            <div className="stat-card"><span>Empresas que entraron</span><strong>{uso.totales.empresas}</strong></div>
            <div className="stat-card"><span>Personas (30 días)</span><strong>{uso.totales.personas}</strong></div>
            <div className="stat-card"><span>Personas esta semana</span><strong>{uso.totales.personasSemana}</strong></div>
            <div className="stat-card"><span>Pantallas abiertas</span><strong>{uso.totales.visitas}</strong></div>
          </div>
          <div className="table-card"><div className="table-responsive">
            <table className="data-table tabla-compacta">
              <thead><tr><th>Sección</th><th className="num">Veces</th><th className="num">Personas</th><th className="num">Empresas</th><th>Uso</th></tr></thead>
              <tbody>{uso.secciones.map((s) => (
                <tr key={s.seccion}>
                  <td>{s.seccion}</td><td className="num">{s.visitas}</td><td className="num">{s.personas}</td><td className="num">{s.empresas}</td>
                  <td><span className="operador__barra" style={{ width: `${Math.round((100 * s.visitas) / Math.max(1, uso.secciones[0]?.visitas ?? 1))}%` }} /></td>
                </tr>))}
                {uso.secciones.length === 0 && <tr><td colSpan={5} className="muted">Todavía nadie abrió pantallas en estos días.</td></tr>}
              </tbody>
            </table>
          </div></div>
        </>
      ) : <div className="state-card">Cargando...</div>)}
      {pestana === 'comentarios' && (comentarios ? (
        <ul className="operador__comentarios">
          {comentarios.length === 0 && <li className="state-card">Todavía no llegaron comentarios.</li>}
          {comentarios.map((c) => (
            <li key={c.id} className={`table-card operador__comentario${c.leido ? ' operador__comentario--leido' : ''}`}>
              <p><strong>{TIPO_COMENTARIO[c.tipo] ?? c.tipo}</strong> · {c.empresa} · {c.persona ?? '—'} {c.email && <small className="muted">({c.email})</small>}</p>
              <p className="operador__texto">{c.texto}</p>
              <p className="muted"><small>{c.creadoEn.slice(0, 16).replace('T', ' ')} · en {c.pantalla ?? '—'}</small></p>
              <Button size="sm" variant="secondary" onClick={() => alternarLeido(c)}>{c.leido ? 'Marcar sin leer' : 'Marcar leído'}</Button>
            </li>))}
        </ul>
      ) : <div className="state-card">Cargando...</div>)}
      {pestana === 'empresas' && (
      <div className="table-card"><div className="table-responsive">
        <table className="data-table tabla-compacta">
          <thead><tr><th>Empresa</th><th>Plan</th><th>Vence</th><th className="num">Ha</th><th>Último uso</th><th>Acciones</th></tr></thead>
          <tbody>{empresas?.map((e) => (
            <tr key={e.id} className={e.activa ? '' : 'fila-inactiva'}>
              <td><strong>{e.nombre}</strong><br /><small className="muted">{e.contacto ?? '—'} · {e.usuarios} usuario(s) · desde {e.creadaEn.slice(0, 10)}</small></td>
              <td><select value={e.plan} onChange={(ev) => cambiar(e, { plan: ev.target.value })}>{PLANES.map((p) => <option key={p}>{p}</option>)}</select></td>
              <td className={e.vigenteHasta && e.vigenteHasta < new Date().toISOString().slice(0, 10) ? 'texto-alerta' : ''}>{e.vigenteHasta ?? 'sin límite'}</td>
              <td className="num">{e.hectareas}</td>
              <td>{e.ultimoUso?.slice(0, 10) ?? '—'}</td>
              <td className="acciones">
                <Button size="sm" variant="secondary" onClick={() => cambiar(e, { vigenteHasta: sumarMeses(e.vigenteHasta, 1) })}>+1 mes</Button>
                <Button size="sm" variant="secondary" onClick={() => cambiar(e, { vigenteHasta: sumarMeses(e.vigenteHasta, 12) })}>+1 año</Button>
                <Button size="sm" variant="secondary" onClick={() => cambiar(e, { activa: !e.activa })}>{e.activa ? 'Suspender' : 'Reactivar'}</Button>
              </td>
            </tr>))}</tbody>
        </table>
      </div></div>
      )}
      <Button variant="ghost" onClick={() => { try { sessionStorage.removeItem(CLAVE); } catch { /* nada */ } setToken(''); setEmpresas(null); }}>Salir</Button>
    </section>
  );
}

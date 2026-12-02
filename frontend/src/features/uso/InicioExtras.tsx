import { useState } from 'react';
import { Link } from 'react-router';
import { apiFetch } from '../../api/apiClient';
import Button from '../../components/ui/Button';
import { useCarga } from '../../hooks/useCarga';

interface Progreso { predios: number; parcelas: number; parcelasUbicadas: number; insumosConStock: number; campanas: number; labores: number; usuarios: number; maquinas: number }
interface Resumen { hecho: string[]; viene: string[]; atencion: string[]; texto: string }

const CLAVE = 'agrocontrol.recorridoOculto';
const oculto = () => { try { return localStorage.getItem(CLAVE) === '1'; } catch { return false; } };

// Primeros pasos para una empresa nueva: se tachan solos a medida que carga datos.
export function RecorridoInicial() {
  const { datos: p } = useCarga((signal) => apiFetch<Progreso>('/empresa/progreso', { signal }), null);
  const [cerrado, setCerrado] = useState(oculto);
  if (!p || cerrado) return null;
  const pasos = [
    { hecho: p.parcelas > 0, texto: 'Cargue sus predios y parcelas', link: '/importar', accion: 'Importar de Excel' },
    { hecho: p.parcelasUbicadas > 0, texto: 'Ubique las parcelas en el mapa', link: '/mapa', accion: 'Abrir mapa' },
    { hecho: p.insumosConStock > 0, texto: 'Cargue el stock de insumos con su precio', link: '/insumos', accion: 'Ir a insumos' },
    { hecho: p.campanas > 0, texto: 'Abra la primera campaña', link: '/campanas', accion: 'Nueva campaña' },
    { hecho: p.labores > 0, texto: 'Planifique una labor y su orden de trabajo', link: '/labores', accion: 'Ir a labores' },
    { hecho: p.maquinas > 0, texto: 'Registre sus máquinas', link: '/maquinaria', accion: 'Ir a maquinaria' },
    { hecho: p.usuarios > 1, texto: 'Invite a su jefe de campo y operarios', link: '/usuarios', accion: 'Crear usuarios' },
  ];
  const hechos = pasos.filter((x) => x.hecho).length;
  if (hechos === pasos.length) return null;
  return (
    <div className="entity-form recorrido">
      <div className="barra-resultados">
        <h3 className="panel-title">Primeros pasos · {hechos} de {pasos.length}</h3>
        <Button variant="ghost" size="sm" type="button" onClick={() => { try { localStorage.setItem(CLAVE, '1'); } catch { /* nada */ } setCerrado(true); }}>Ocultar</Button>
      </div>
      <div className="avance-barra__pista" role="progressbar" aria-valuenow={hechos} aria-valuemin={0} aria-valuemax={pasos.length}>
        <div className="avance-barra__relleno" style={{ width: `${(hechos / pasos.length) * 100}%` }} />
      </div>
      <ol className="recorrido__pasos">
        {pasos.map((x) => (
          <li key={x.texto} className={x.hecho ? 'hecho' : ''}>
            <span>{x.hecho ? '✓' : '○'} {x.texto}</span>
            {!x.hecho && <Link to={x.link}>{x.accion} →</Link>}
          </li>
        ))}
      </ol>
    </div>
  );
}

// Lo que pasó y lo que viene, listo para mandar por WhatsApp o correo al dueño.
export function ResumenSemanal() {
  const { datos: r, error } = useCarga((signal) => apiFetch<Resumen>('/resumen-semanal', { signal }), null);
  const [copiado, setCopiado] = useState(false);
  if (error || !r) return null;
  const bloque = (titulo: string, items: string[], vacio: string) => (
    <div><strong>{titulo}</strong>{items.length === 0 ? <p className="muted">{vacio}</p> : <ul>{items.map((i) => <li key={i}>{i}</li>)}</ul>}</div>
  );
  return (
    <div className="entity-form">
      <div className="barra-resultados">
        <h3 className="panel-title">Resumen de la semana</h3>
        <div className="acciones">
          <Button size="sm" variant="secondary" type="button" onClick={() => navigator.clipboard.writeText(r.texto).then(() => setCopiado(true))}>{copiado ? 'Copiado ✓' : 'Copiar'}</Button>
          <a className="btn-link" href={`https://wa.me/?text=${encodeURIComponent(r.texto)}`} target="_blank" rel="noreferrer">WhatsApp</a>
          <a className="btn-link" href={`mailto:?subject=${encodeURIComponent('Resumen semanal AgroControl')}&body=${encodeURIComponent(r.texto.replace(/\*/g, ''))}`}>Correo</a>
        </div>
      </div>
      <div className="avance-grid">
        {bloque('✅ Lo que se hizo', r.hecho, 'Sin movimientos cargados.')}
        {bloque('📅 Lo que viene', r.viene, 'Nada planificado.')}
        {bloque('⚠️ Atención', r.atencion, 'Todo en orden.')}
      </div>
    </div>
  );
}

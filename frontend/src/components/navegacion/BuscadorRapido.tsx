import { Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../../features/auth/context/useAuth';
import { buscar, GRUPOS, nombreDe } from '../../shared/navegacion/secciones';
import { ICONO_SECCION } from '../../shared/utils/iconos';
import { useSecciones } from './useSecciones';

// "¿A dónde quiere ir?": Ctrl+K (o el botón buscar) abre un buscador de secciones por palabras del campo.
export default function BuscadorRapido() {
  const items = useSecciones();
  const { sesion } = useAuth();
  const navigate = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const [texto, setTexto] = useState('');
  const [marcado, setMarcado] = useState(0);
  const entrada = useRef<HTMLInputElement>(null);
  const resultados = useMemo(() => buscar(items, texto).slice(0, 8), [items, texto]);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setAbierto(true); }
    };
    const abrir = () => setAbierto(true);
    window.addEventListener('keydown', tecla);
    window.addEventListener('agrocontrol:buscar', abrir);
    return () => { window.removeEventListener('keydown', tecla); window.removeEventListener('agrocontrol:buscar', abrir); };
  }, []);

  useEffect(() => { if (abierto) setTimeout(() => entrada.current?.focus(), 0); }, [abierto]);

  if (!abierto) return null;
  const cerrar = () => { setAbierto(false); setTexto(''); setMarcado(0); };
  const ir = (ruta: string) => { navigate(ruta); cerrar(); };

  return (
    <div className="buscador-capa" onClick={cerrar} role="dialog" aria-modal="true" aria-label="Buscar sección">
      <div className="buscador" onClick={(e) => e.stopPropagation()}>
        <label className="buscador__campo">
          <Search size={20} aria-hidden />
          <input ref={entrada} value={texto} placeholder="¿A dónde quiere ir? (diésel, deuda, lluvia, plaga...)"
            onChange={(e) => { setTexto(e.target.value); setMarcado(0); }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') cerrar();
              else if (e.key === 'ArrowDown') { e.preventDefault(); setMarcado((m) => Math.min(m + 1, resultados.length - 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setMarcado((m) => Math.max(m - 1, 0)); }
              else if (e.key === 'Enter' && resultados[marcado]) ir(resultados[marcado].ruta);
            }} />
          <kbd>Esc</kbd>
        </label>
        <ul className="buscador__lista" role="listbox">
          {resultados.length === 0 && <li className="muted buscador__vacio">No encontré esa sección. Pruebe con otra palabra.</li>}
          {resultados.map((r, i) => {
            const Icono = ICONO_SECCION[r.seccion];
            return (
              <li key={r.seccion} role="option" aria-selected={i === marcado}>
                <button type="button" className={`buscador__item${i === marcado ? ' buscador__item--marcado' : ''}`}
                  onMouseEnter={() => setMarcado(i)} onClick={() => ir(r.ruta)} style={{ '--color': GRUPOS[r.grupo].color, '--claro': GRUPOS[r.grupo].claro } as CSSProperties}>
                  <span className="buscador__icono"><Icono size={18} aria-hidden /></span>
                  <span><strong>{nombreDe(r, sesion?.rol)}</strong><small>{r.descripcion}</small></span>
                  <em>{GRUPOS[r.grupo].nombre}</em>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}


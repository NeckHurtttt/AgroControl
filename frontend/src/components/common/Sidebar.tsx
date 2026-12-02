import { Search, Sprout } from 'lucide-react';
import type { CSSProperties } from 'react';
import { NavLink } from 'react-router';
import { useAuth } from '../../features/auth/context/useAuth';
import { GRUPOS, nombreDe, type Grupo } from '../../shared/navegacion/secciones';
import { ICONO_SECCION } from '../../shared/utils/iconos';
import { abrirBuscador } from '../../shared/navegacion/eventos';
import { useSecciones } from '../navegacion/useSecciones';

// Barra lateral agrupada: cada grupo con su color (campo verde, almacén trigo, plata azul, gestión violeta).
export default function Sidebar() {
  const { sesion } = useAuth();
  const items = useSecciones();
  const grupos = (Object.keys(GRUPOS) as Grupo[]).map((g) => ({ g, items: items.filter((i) => i.grupo === g) })).filter((x) => x.items.length > 0);

  return (
    <aside className="sidebar">
      <div className="sidebar__brand">
        <span className="sidebar__brand-mark"><Sprout size={22} aria-hidden /></span>
        <div>
          <strong>AgroControl</strong>
          <small>Su campo, en orden</small>
        </div>
      </div>
      <button type="button" className="sidebar__buscar" onClick={abrirBuscador}>
        <Search size={16} aria-hidden /> Buscar... <kbd>Ctrl K</kbd>
      </button>
      <nav className="sidebar__nav" aria-label="Navegación principal">
        {grupos.map(({ g, items: delGrupo }) => (
          <div key={g} className="sidebar__grupo" style={{ '--color': GRUPOS[g].color } as CSSProperties}>
            {g !== 'inicio' && <p className="sidebar__titulo">{GRUPOS[g].nombre}</p>}
            {delGrupo.map((item) => {
              const Icono = ICONO_SECCION[item.seccion];
              return (
                <NavLink key={item.ruta} to={item.ruta} end={item.ruta === '/'}
                  className={({ isActive }) => `sidebar__link${isActive ? ' sidebar__link--active' : ''}`}>
                  <span className="sidebar__icono"><Icono size={17} strokeWidth={2} aria-hidden /></span>
                  {nombreDe(item, sesion?.rol)}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>
      <svg className="sidebar__surcos" viewBox="0 0 240 120" preserveAspectRatio="none" aria-hidden>
        {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M-10 ${120 - i * 14} Q 120 ${60 - i * 10} 250 ${100 - i * 16}`} />)}
      </svg>
    </aside>
  );
}

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useRef, type CSSProperties } from 'react';
import { NavLink, useLocation } from 'react-router';
import { useAuth } from '../../features/auth/context/useAuth';
import { GRUPOS, nombreDe } from '../../shared/navegacion/secciones';
import { ICONO_SECCION } from '../../shared/utils/iconos';
import { useSecciones } from './useSecciones';

// Modo tarjetas: las secciones como tarjetas de colores que se deslizan (dedo, rueda del mouse o flechas).
export default function BarraTarjetas() {
  const { sesion } = useAuth();
  const items = useSecciones();
  const pista = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  // La tarjeta de la pantalla actual siempre a la vista
  useEffect(() => {
    pista.current?.querySelector('.tarjeta-nav--activa')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }, [pathname]);
  const mover = (dir: number) => pista.current?.scrollBy({ left: dir * pista.current.clientWidth * 0.8, behavior: 'smooth' });
  return (
    <div className="barra-tarjetas">
      <button type="button" className="barra-tarjetas__flecha" onClick={() => mover(-1)} aria-label="Ver anteriores"><ChevronLeft size={20} /></button>
      <div ref={pista} className="barra-tarjetas__pista" onWheel={(e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) pista.current?.scrollBy({ left: e.deltaY }); }}>
        {items.map((it) => {
          const Icono = ICONO_SECCION[it.seccion];
          const g = GRUPOS[it.grupo];
          return (
            <NavLink key={it.seccion} to={it.ruta} end={it.ruta === '/'} style={{ '--color': g.color, '--claro': g.claro } as CSSProperties}
              className={({ isActive }) => `tarjeta-nav${isActive ? ' tarjeta-nav--activa' : ''}`}>
              <span className="tarjeta-nav__icono"><Icono size={20} aria-hidden /></span>
              <span className="tarjeta-nav__texto"><strong>{nombreDe(it, sesion?.rol)}</strong><small>{it.descripcion}</small></span>
            </NavLink>
          );
        })}
      </div>
      <button type="button" className="barra-tarjetas__flecha" onClick={() => mover(1)} aria-label="Ver siguientes"><ChevronRight size={20} /></button>
    </div>
  );
}

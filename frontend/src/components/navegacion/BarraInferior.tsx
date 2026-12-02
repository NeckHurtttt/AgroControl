import { Compass } from 'lucide-react';
import { NavLink } from 'react-router';
import { useAuth } from '../../features/auth/context/useAuth';
import { nombreDe } from '../../shared/navegacion/secciones';
import { ICONO_SECCION } from '../../shared/utils/iconos';
import { useSecciones } from './useSecciones';

// En el celular: los 4 accesos más usados al alcance del pulgar y "Más" abre la rueda.
const PRIORIDAD = ['inicio', 'labores', 'campanas', 'mapa', 'insumos', 'clima', 'incidencias', 'maquinaria', 'cosechas'];

export default function BarraInferior({ onMas }: { onMas: () => void }) {
  const { sesion } = useAuth();
  const items = useSecciones();
  const principales = PRIORIDAD.map((s) => items.find((i) => i.seccion === s)).filter((i) => i !== undefined).slice(0, 4);
  return (
    <nav className="barra-inferior" aria-label="Accesos principales">
      {principales.map((it) => {
        const Icono = ICONO_SECCION[it.seccion];
        return (
          <NavLink key={it.seccion} to={it.ruta} end={it.ruta === '/'} className={({ isActive }) => `barra-inferior__item${isActive ? ' barra-inferior__item--activo' : ''}`}>
            <Icono size={22} aria-hidden />
            <span>{nombreDe(it, sesion?.rol)}</span>
          </NavLink>
        );
      })}
      <button type="button" className="barra-inferior__item" onClick={onMas}>
        <Compass size={22} aria-hidden />
        <span>Más</span>
      </button>
    </nav>
  );
}

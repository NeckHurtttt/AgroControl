import { apiFetch } from '../../api/apiClient';
import { useCarga } from '../../hooks/useCarga';
import { hoyISO } from '../../utils/formato';

interface Empresa {
  id: number;
  nombre: string;
  pruebaHasta: string | null;
  diasDePrueba: number | null;
  activa: boolean;
}

// Barra fina arriba del contenido mientras dura la prueba gratis, y aviso fuerte cuando termina.
export default function AvisoPrueba() {
  const { datos: empresa } = useCarga<Empresa | null>((signal) => apiFetch<Empresa>('/empresa', { signal }), null);
  if (!empresa || (empresa.activa && empresa.pruebaHasta === null)) return null;

  const vencida = !empresa.activa || (empresa.pruebaHasta !== null && empresa.pruebaHasta < hoyISO());
  if (vencida) {
    return (
      <div className="aviso-prueba aviso-prueba--vencida" role="alert">
        Terminó la prueba de <strong>{empresa.nombre}</strong>. Sus datos siguen ahí para consultar y exportar; para seguir cargando, active su plan.
      </div>
    );
  }
  return (
    <div className="aviso-prueba" role="status">
      Prueba gratis: {empresa.diasDePrueba === 1 ? 'queda 1 día' : `quedan ${empresa.diasDePrueba} días`}.
    </div>
  );
}

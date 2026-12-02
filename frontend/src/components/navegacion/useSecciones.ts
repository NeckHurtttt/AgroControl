import { useAuth } from '../../features/auth/context/useAuth';
import { SECCIONES } from '../../shared/navegacion/secciones';

/** Secciones que este usuario puede ver, en el orden del catálogo. */
export function useSecciones() {
  const { puedeVer } = useAuth();
  return SECCIONES.filter((s) => puedeVer(s.seccion));
}

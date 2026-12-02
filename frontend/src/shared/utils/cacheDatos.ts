// Últimos datos recibidos por pantalla: permiten volver a una pestaña sin esperar y seguir viéndola
// si se corta la señal, incluso si se cierra y se vuelve a abrir la app. Se borran al cerrar sesión.
const PREFIJO = 'agrocontrol.cache:';
const datos = new Map<string, unknown>();
const oyentes = new Set<() => void>();
let sinConexion = false;

function delDispositivo(clave: string): unknown {
  try {
    const texto = localStorage.getItem(PREFIJO + clave);
    if (texto === null) return undefined;
    const valor = JSON.parse(texto) as unknown;
    datos.set(clave, valor);
    return valor;
  } catch {
    return undefined;
  }
}

export const leerCache = (clave: string) => (datos.has(clave) ? datos.get(clave) : delDispositivo(clave));
export const tieneCache = (clave: string) => datos.has(clave) || delDispositivo(clave) !== undefined;
export const guardarCache = (clave: string, valor: unknown) => {
  datos.set(clave, valor);
  try { localStorage.setItem(PREFIJO + clave, JSON.stringify(valor)); } catch { /* lleno o bloqueado: queda en memoria */ }
};

export function marcarConexion(hayConexion: boolean) {
  if (sinConexion === !hayConexion) return;
  sinConexion = !hayConexion;
  oyentes.forEach((oyente) => oyente());
}

export function limpiarCache() {
  datos.clear();
  try {
    Object.keys(localStorage).filter((k) => k.startsWith(PREFIJO)).forEach((k) => localStorage.removeItem(k));
  } catch { /* nada guardado */ }
  marcarConexion(true);
}

export const estaSinConexion = () => sinConexion;

export function alCambiarConexion(oyente: () => void) {
  oyentes.add(oyente);
  return () => { oyentes.delete(oyente); };
}

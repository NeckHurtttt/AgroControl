// Lee la fecha de vencimiento (exp) de un JWT SOLO para la experiencia de usuario:
// cerrar la sesión a tiempo y avisar, en vez de esperar a que una operación falle con 401.
// No verifica la firma ni da permisos: el contenido de un JWT se puede decodificar (no está cifrado)
// y quien decide si el token es válido es siempre Spring Security en el servidor.

function base64UrlATexto(trozo: string): string {
  const base64 = trozo.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(trozo.length / 4) * 4, "=");
  return atob(base64);
}

// Devuelve el vencimiento en milisegundos, o null si el token no trae un exp legible.
export function vencimientoMs(token: string): number | null {
  const partes = token.split(".");
  if (partes.length !== 3) return null;
  try {
    const carga = JSON.parse(base64UrlATexto(partes[1])) as { exp?: unknown };
    return typeof carga.exp === "number" && Number.isFinite(carga.exp) ? carga.exp * 1000 : null;
  } catch {
    return null; // no es un JWT legible: se deja que el servidor responda 401 si corresponde
  }
}

// Margen de 30 s: el reloj del teléfono puede ir un poco adelantado o atrasado respecto del servidor.
const MARGEN_MS = 30_000;

export function estaVencido(token: string, ahora: number = Date.now()): boolean {
  const vence = vencimientoMs(token);
  return vence !== null && ahora >= vence - MARGEN_MS;
}

// Milisegundos que faltan para cerrar la sesión (null = el token no informa vencimiento).
export function msHastaVencer(token: string, ahora: number = Date.now()): number | null {
  const vence = vencimientoMs(token);
  return vence === null ? null : Math.max(0, vence - MARGEN_MS - ahora);
}

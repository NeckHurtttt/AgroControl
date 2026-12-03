import { ApiError } from "../infra/http/errores";

// Reglas PURAS de la cola de sincronización (sin SQLite ni red): se prueban con Vitest en tests/sincronizacion.test.ts.

export const INTENTOS_POR_RONDA = 3;
const ESPERA_BASE_MS = 1_000;
const ESPERA_MAXIMA_MS = 15_000;

// Solo se reintenta lo que puede salir bien con solo esperar. Un 400/403/404/409 no cambia por repetirlo.
export function esReintentable(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false;
  return error.status === 0 || error.status === 408 || error.status === 429 || error.status >= 500;
}

// Espera exponencial con tope: 1 s, 2 s, 4 s, 8 s, 15 s, 15 s...
export function esperaMs(intento: number): number {
  return Math.min(ESPERA_BASE_MS * 2 ** Math.max(0, intento - 1), ESPERA_MAXIMA_MS);
}

export const dormir = (ms: number) => new Promise<void>((listo) => setTimeout(listo, ms));

// Ejecuta `accion` hasta `intentos` veces mientras el error sea reintentable.
// Es seguro SOLO porque cada envío lleva Idempotency-Key (POST/PUT) o es un DELETE (idempotente por definición).
export async function conReintentos<T>(
  accion: (intento: number) => Promise<T>,
  { intentos = INTENTOS_POR_RONDA, esperar = dormir }: { intentos?: number; esperar?: (ms: number) => Promise<void> } = {},
): Promise<T> {
  for (let intento = 1; ; intento++) {
    try {
      return await accion(intento);
    } catch (e) {
      if (intento >= intentos || !esReintentable(e)) throw e;
      await esperar(esperaMs(intento));
    }
  }
}

// Clave de idempotencia (8 a 80 caracteres, lo que exige IdempotenciaFilter del backend).
// Se genera UNA vez por cambio y se guarda en SQLite: todos los reintentos de ese cambio usan la misma.
export function nuevaClave(ahora: number = Date.now(), azar: () => number = Math.random): string {
  const aleatorio = globalThis.crypto?.randomUUID?.();
  if (aleatorio) return `movil-${aleatorio}`;
  const trozo = () => Math.floor(azar() * 0x100000000).toString(16).padStart(8, "0");
  return `movil-${ahora.toString(36)}-${trozo()}${trozo()}${trozo()}`;
}

// DELETE repetido: si el primer intento sí borró pero la respuesta se perdió, el segundo recibe 404.
// Para una BAJA, "ya no existe" es justamente el resultado buscado.
export function bajaYaAplicada(error: unknown): boolean {
  return error instanceof ApiError && error.status === 404;
}

// Antes de borrar, la versión del servidor debe ser la misma que vio el usuario.
// Si otro usuario lo editó mientras tanto, NO se borra en silencio: queda como conflicto.
export function bajaEnConflicto(versionLocal: number, versionServidor: number | undefined): boolean {
  return versionServidor !== undefined && versionServidor !== versionLocal;
}

// Un 401 (sesión vencida) o falta de red después de reintentar: no tiene sentido seguir con el resto de la cola.
export function detieneLaRonda(error: unknown): boolean {
  return error instanceof ApiError && (error.status === 0 || error.status === 401);
}

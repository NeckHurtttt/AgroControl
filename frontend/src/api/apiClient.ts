import { EnCola, encolar, sincronizar } from '../shared/utils/colaEnvios';
import { API_URL } from '../config/env';
import { leerSesion } from '../features/auth/services/sesionStorage';

// AuthContext se suscribe para volver al login cuando el backend responde 401 (token vencido).
let manejarSesionExpirada: (() => void) | null = null;

export function alExpirarSesion(handler: () => void) {
  manejarSesionExpirada = handler;
  return () => {
    if (manejarSesionExpirada === handler) manejarSesionExpirada = null;
  };
}

export class ApiError extends Error {
  status: number;
  campos: Record<string, string>;
  /** El login pide el código de la app autenticadora (doble factor). */
  requiereCodigo: boolean;

  constructor(status: number, message: string, campos: Record<string, string> = {}, requiereCodigo = false) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.campos = campos;
    this.requiereCodigo = requiereCodigo;
  }
}

// Forma del ProblemDetail (RFC 9457) que devuelve GlobalExceptionHandler en Spring Boot.
interface ProblemDetailBody {
  title?: string;
  detail?: string;
  errores?: Record<string, string>;
  requiereCodigo?: boolean;
}

// Para archivos protegidos: un <img src> no puede enviar el token.
export async function apiBlob(endpoint: string, signal?: AbortSignal): Promise<Blob> {
  const token = leerSesion()?.token;
  const response = await fetch(`${API_URL}${endpoint}`, {
    signal,
    headers: token ? { Authorization: `Bearer ${token}` } : undefined,
  });
  if (!response.ok) throw new ApiError(response.status, 'No se pudo abrir el archivo');
  return response.blob();
}

/** sinSenal: si no hay conexión, la carga queda en la cola del dispositivo (con este nombre) y se envía después. */
export type OpcionesApi = RequestInit & { sinSenal?: string };

export async function apiFetch<T>(
  endpoint: string,
  opciones: OpcionesApi = {},
): Promise<T> {
  const { sinSenal, ...options } = opciones;
  const headers = new Headers(options.headers);
  if (sinSenal && !headers.has('Idempotency-Key')) headers.set('Idempotency-Key', crypto.randomUUID());
  // Con FormData el navegador pone el Content-Type y el separador
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const token = leerSesion()?.token;
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${endpoint}`, { ...options, headers });
  } catch (err) {
    if (sinSenal && typeof options.body !== 'object') {
      encolar({ clave: headers.get('Idempotency-Key') as string, endpoint, metodo: options.method ?? 'POST',
        cuerpo: (options.body as string | undefined) ?? null, etiqueta: sinSenal, usuarioId: leerSesion()?.usuarioId });
      throw new EnCola(sinSenal);
    }
    throw err;
  }

  if (response.status === 401 && token) {
    manejarSesionExpirada?.();
  }

  if (!response.ok) {
    const detail = await response.text();
    let body: ProblemDetailBody = {};
    try {
      body = JSON.parse(detail) as ProblemDetailBody;
    } catch {
      // El backend respondió texto plano o nada: usamos el texto tal cual.
    }
    throw new ApiError(
      response.status,
      body.detail || body.title || detail || response.statusText || 'Error HTTP',
      body.errores,
      body.requiereCodigo === true,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json() as Promise<T>;
}

/** Manda la cola de cargas hechas sin señal (al volver la conexión, al abrir la app y cada 30 s). */
export function sincronizarCola() {
  return sincronizar((e) => {
    const headers = new Headers({ 'Idempotency-Key': e.clave });
    if (e.cuerpo !== null) headers.set('Content-Type', 'application/json');
    const token = leerSesion()?.token;
    if (token) headers.set('Authorization', `Bearer ${token}`);
    return fetch(`${API_URL}${e.endpoint}`, { method: e.metodo, headers, body: e.cuerpo ?? undefined });
  }, leerSesion()?.usuarioId);
}

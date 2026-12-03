import { estadoRed } from "../red/estadoRed";
import { ApiError, errorDeRespuesta } from "./errores";

const TIEMPO_MAXIMO_MS = 10_000;

// AuthContext fija estos datos al iniciar o recuperar la sesión; el token nunca se escribe en logs.
let conexion: { url: string; token: string | null; alExpirar: () => void } = { url: "", token: null, alExpirar: () => {} };

export function configurarConexion(nueva: Partial<typeof conexion>) {
  conexion = { ...conexion, ...nueva };
}

export const limpiarUrl = (url: string): string => url.trim().replace(/\/+$/, "").replace(/\/api$/, "");
export const urlDe = (ruta: string): string => `${conexion.url}${ruta}`;
export const cabeceraAuth = (): Record<string, string> => (conexion.token ? { Authorization: `Bearer ${conexion.token}` } : {});

// Único lugar que usa fetch: URL, token, tiempo máximo, JSON y errores.
export async function pedir<T>(ruta: string, opciones: RequestInit = {}, tiempoMs = TIEMPO_MAXIMO_MS): Promise<T> {
  const tokenUsado = conexion.token;
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), tiempoMs);
  try {
    let respuesta: Response;
    let texto: string;
    try {
      respuesta = await fetch(urlDe(ruta), {
        ...opciones,
        signal: control.signal,
        headers: { Accept: "application/json", ...cabeceraAuth(), ...(opciones.headers as Record<string, string>) },
      });
      texto = await respuesta.text(); // 204 llega vacío: no se intenta leer JSON
    } catch {
      // Tres causas distintas, tres mensajes distintos: no todo fallo es "no hay internet".
      throw new ApiError(
        0,
        control.signal.aborted
          ? "El servidor tardó demasiado en responder."
          : estadoRed() === false
            ? "El teléfono no tiene conexión (Wi-Fi o datos apagados). Los predios se pueden editar en «Sin conexión»."
            : `No se pudo conectar con ${conexion.url}. Revise la dirección, la red y que el backend esté encendido.`,
      );
    }
    let datos: unknown = null;
    if (texto) {
      try {
        datos = JSON.parse(texto);
      } catch {
        if (respuesta.ok) throw new ApiError(respuesta.status, "El servidor no envió JSON válido.");
      }
    }
    if (!respuesta.ok) {
      // Solo si el token rechazado sigue siendo el actual: una respuesta vieja no cierra la sesión nueva.
      if (respuesta.status === 401 && tokenUsado && tokenUsado === conexion.token) conexion.alExpirar();
      throw errorDeRespuesta(respuesta.status, datos);
    }
    return datos as T;
  } finally {
    clearTimeout(reloj);
  }
}

export const conJson = (method: "POST" | "PUT", datos: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(datos),
});

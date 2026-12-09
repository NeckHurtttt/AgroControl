import { useEffect, useSyncExternalStore } from "react";
import { pedir } from "../infra/http/apiClient";
import { marcarNovedadCon, pedirRefresco } from "./pulsoVivo";

// Canal de novedades en vivo (long polling a /api/novedades): el servidor responde apenas otro usuario
// cambia algo, con su nombre. Con eso: aviso "Tito agregó un predio", la tarjeta nueva resaltada y el
// nombre en el aviso de conflicto al editar. Si el canal falla, sigue funcionando el refresco cada 5 s.

export type Novedad = Readonly<{
  id: number; entidad: string; idEntidad: number; accion: string; usuarioId: number | null; usuario: string | null; fecha: string;
}>;
type Respuesta = { ultimo: number; cambios: Novedad[] };

export const ESPERA_S = 20;
export const RESALTADO_MS = 6000;
const PAUSA_TRAS_ERROR_MS = 5000;

export const novedadesApi = {
  // El servidor puede tardar hasta ESPERA_S: el tiempo máximo del pedido es mayor.
  esperar: (desde: number | null) =>
    pedir<Respuesta>(desde === null ? "/api/novedades" : `/api/novedades?desde=${desde}&espera=${ESPERA_S}`, {}, (ESPERA_S + 15) * 1000),
};

const SUSTANTIVO: Record<string, string> = {
  PREDIO: "un predio", PARCELA: "una parcela", INCIDENCIA: "una incidencia", INSUMO: "un insumo", CULTIVO: "un cultivo",
  CAMPANA: "una campaña", COSECHA: "una cosecha", MOVIMIENTO_INSUMO: "un movimiento de insumo", ORDEN_TRABAJO: "una orden de trabajo",
};
const VERBO: Record<string, string> = {
  CREAR: "agregó", REGISTRAR: "registró", REGISTRAR_COMPRA: "registró", GUARDAR: "guardó", ACTUALIZAR: "editó", EDITAR: "editó",
  ELIMINAR: "eliminó", ANULAR: "anuló", CANCELAR: "canceló", UBICAR: "ubicó en el mapa", IMPORTAR: "importó",
};

export function textoNovedad(n: Pick<Novedad, "entidad" | "accion" | "usuario">): string {
  const quien = n.usuario ?? "Otro usuario";
  return `${quien} ${VERBO[n.accion] ?? "actualizó"} ${SUSTANTIVO[n.entidad] ?? "un registro"}.`;
}

// Últimos cambios de otros, para saber quién tocó qué (aviso de conflicto) y qué resaltar.
const recientes: Novedad[] = [];
let resaltados: ReadonlySet<string> = new Set();
const oyentes = new Set<() => void>();
const clave = (entidad: string, id: number) => `${entidad}#${id}`;

export function recibirNovedades(cambios: readonly Novedad[], miUsuarioId: number) {
  const ajenos = cambios.filter((n) => n.usuarioId !== miUsuarioId);
  if (ajenos.length === 0) return;
  recientes.push(...ajenos);
  recientes.splice(0, Math.max(0, recientes.length - 30));
  const nuevas = ajenos.map((n) => clave(n.entidad, n.idEntidad));
  resaltados = new Set([...resaltados, ...nuevas]);
  oyentes.forEach((o) => o());
  setTimeout(() => {
    const quedan = new Set(resaltados);
    nuevas.forEach((k) => quedan.delete(k));
    resaltados = quedan;
    oyentes.forEach((o) => o());
  }, RESALTADO_MS);
  const ultimo = ajenos[ajenos.length - 1];
  marcarNovedadCon(ajenos.length > 1 ? `${textoNovedad(ultimo)} (y ${ajenos.length - 1} cambio(s) más)` : textoNovedad(ultimo));
  pedirRefresco();
}

// Nombre de quien cambió por última vez este registro, si fue en esta sesión.
export function quienCambio(entidad: string, id: number): string | null {
  for (let i = recientes.length - 1; i >= 0; i--) {
    const n = recientes[i];
    if (n.entidad === entidad && n.idEntidad === id) return n.usuario;
  }
  return null;
}

export function olvidarNovedades() {
  recientes.length = 0;
  resaltados = new Set();
  oyentes.forEach((o) => o());
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

// true durante unos segundos si otro usuario acaba de crear o cambiar este registro.
export function useResaltado(entidad: string, id: number): boolean {
  const leer = () => resaltados.has(clave(entidad, id));
  return useSyncExternalStore(suscribir, leer, leer);
}

// Se monta una vez (layout remoto). Pide, espera la respuesta y vuelve a pedir; al cerrar sesión se detiene.
export function useCanalNovedades(miUsuarioId: number | null) {
  useEffect(() => {
    if (miUsuarioId === null) return;
    let activo = true;
    void (async () => {
      let desde: number | null = null;
      while (activo) {
        try {
          const r = await novedadesApi.esperar(desde);
          if (!activo) break;
          if (desde !== null) recibirNovedades(r.cambios, miUsuarioId);
          desde = r.ultimo;
        } catch {
          // Sin red o servidor viejo sin /api/novedades: se reintenta con calma; el refresco de 5 s sigue.
          await new Promise((listo) => setTimeout(listo, PAUSA_TRAS_ERROR_MS));
        }
      }
    })();
    return () => {
      activo = false;
    };
  }, [miUsuarioId]);
}

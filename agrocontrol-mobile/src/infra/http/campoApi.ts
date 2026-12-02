import type { Campana, Cosecha, Cultivo, Incidencia, Labor, Parcela, Predio } from "../../models/agro";
import { pedir } from "./apiClient";
import { ApiError } from "./errores";
import { parcelasApi } from "./parcelasApi";
import { prediosApi } from "./prediosApi";

export type DatosCampo = Readonly<{
  predios: readonly Predio[];
  parcelas: readonly Parcela[];
  cultivos: readonly Cultivo[];
  campanas: readonly Campana[];
  labores: readonly Labor[];
  cosechas: readonly Cosecha[];
  incidencias: readonly Incidencia[];
}>;

// Algunos roles no ven cosechas o incidencias (403): esa parte sale vacía en vez de fallar toda la carga.
async function opcional<T>(ruta: string): Promise<T[]> {
  try {
    return await pedir<T[]>(ruta);
  } catch (e) {
    if (e instanceof ApiError && e.status === 403) return [];
    throw e;
  }
}

export async function cargarCampo(): Promise<DatosCampo> {
  const [predios, parcelas, cultivos, campanas, labores, incidencias, cosechas] = await Promise.all([
    prediosApi.listar(),
    parcelasApi.listar(),
    pedir<Cultivo[]>("/api/cultivos"),
    pedir<Campana[]>("/api/campanas"),
    pedir<Labor[]>("/api/labores"),
    opcional<Incidencia>("/api/incidencias"),
    opcional<Cosecha & { anulado: boolean }>("/api/cosechas"),
  ]);
  return {
    predios,
    parcelas,
    cultivos,
    campanas,
    labores,
    incidencias: incidencias.map((i) => ({ ...i, fecha: i.fecha.slice(0, 10) })),
    cosechas: cosechas.filter((c) => !c.anulado),
  };
}

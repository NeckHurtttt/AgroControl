import type { EstadoLabor, Labor } from '../labores/models/Labor';

export type Grupo = 'atrasada' | 'hoy' | 'proxima' | 'en_curso';

export interface LaborDelDia extends Labor {
  grupo: Grupo;
  diasAtraso: number;
}

const DIA = 86_400_000;
const dias = (desde: string, hasta: string) => Math.round((Date.parse(hasta) - Date.parse(desde)) / DIA);

/**
 * Lo que el operario tiene que mirar hoy: lo que está en curso, lo atrasado, lo de hoy y lo de los próximos 7 días.
 * `locales` pisa el estado del servidor con lo que se hizo en el celular y todavía no llegó (sin señal).
 */
export function laboresDelDia(labores: Labor[], hoy: string, locales: Record<number, EstadoLabor> = {}): LaborDelDia[] {
  const orden: Record<Grupo, number> = { en_curso: 0, atrasada: 1, hoy: 2, proxima: 3 };
  return labores
    .map((l) => ({ ...l, estado: locales[l.id] ?? l.estado }))
    .filter((l) => l.estado !== 'EJECUTADA' && l.estado !== 'CANCELADA')
    .map((l) => {
      const d = dias(l.fechaPlan, hoy);
      const grupo: Grupo = l.estado === 'EN_CURSO' ? 'en_curso' : d > 0 ? 'atrasada' : d === 0 ? 'hoy' : 'proxima';
      return { ...l, grupo, diasAtraso: Math.max(d, 0) };
    })
    .filter((l) => l.grupo !== 'proxima' || dias(hoy, l.fechaPlan) <= 7)
    .sort((a, b) => orden[a.grupo] - orden[b.grupo] || a.fechaPlan.localeCompare(b.fechaPlan) || a.id - b.id);
}

/** Labores hechas hoy en este celular (para el contador "hechas hoy"). */
export const hechasHoy = (locales: Record<number, EstadoLabor>) => Object.values(locales).filter((e) => e === 'EJECUTADA').length;

/** Cantidad total a partir de una dosis por hectárea; redondeo a 2 decimales como el backend. */
export function totalPorDosis(dosisPorHa: number, areaHa: number | null): number | null {
  if (!areaHa || !(dosisPorHa > 0)) return null;
  return Math.round(dosisPorHa * areaHa * 100) / 100;
}

export function saludo(hora: number): string {
  if (hora < 12) return 'Buen día';
  if (hora < 19) return 'Buenas tardes';
  return 'Buenas noches';
}

/** El estado local deja de hacer falta cuando el servidor ya lo tiene igual o más avanzado. */
export function limpiarLocales(locales: Record<number, EstadoLabor>, labores: Labor[]): Record<number, EstadoLabor> {
  const avance: Record<EstadoLabor, number> = { PLANIFICADA: 0, ASIGNADA: 1, EN_CURSO: 2, EJECUTADA: 3, CANCELADA: 3 };
  const quedan: Record<number, EstadoLabor> = {};
  for (const [id, estado] of Object.entries(locales)) {
    const servidor = labores.find((l) => l.id === Number(id));
    if (servidor && avance[servidor.estado] < avance[estado]) quedan[Number(id)] = estado;
  }
  return quedan;
}

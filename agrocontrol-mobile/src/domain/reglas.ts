import type { Parcela, Predio } from "../models/agro";

// Reglas de la relación Predio 1—N Parcela. No conocen React, pantallas ni HTTP.
export const parcelasDe = (predioId: number, parcelas: readonly Parcela[]): Parcela[] =>
  parcelas.filter((p) => p.predioId === predioId);

export const predioExiste = (id: number, predios: readonly Predio[]): boolean => predios.some((p) => p.id === id);

export const puedeEliminarPredio = (id: number, parcelas: readonly Parcela[]): boolean =>
  !parcelas.some((p) => p.predioId === id);

// El código se repite entre predios, pero no dentro del mismo (igual que UNIQUE (id_predio, codigo)).
export const codigoOcupado = (
  predioId: number,
  codigo: string,
  parcelas: readonly Parcela[],
  exceptoId?: number,
): boolean => parcelas.some((p) => p.predioId === predioId && p.codigo === codigo && p.id !== exceptoId);

// Motivo por el que no se puede guardar la parcela, o null si todo está bien.
export function motivoRechazo(
  datos: { predioId: number; codigo: string },
  predios: readonly Predio[],
  parcelas: readonly Parcela[],
  actual?: Parcela,
): string | null {
  const predio = predios.find((p) => p.id === datos.predioId);
  if (!predio) return "El predio elegido no existe.";
  if (actual && actual.predioId !== datos.predioId && !predio.activo) return "No se puede mover a un predio inactivo.";
  if (codigoOcupado(datos.predioId, datos.codigo, parcelas, actual?.id)) return `Ya existe ${datos.codigo} en ese predio.`;
  return null;
}

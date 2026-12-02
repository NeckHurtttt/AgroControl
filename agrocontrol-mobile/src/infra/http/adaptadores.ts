import type { EstadoParcela, Parcela, Predio } from "../../models/agro";

// DTO = forma exacta del JSON del backend. TypeScript no revisa el JSON en ejecución: por eso se adapta aquí.
export type PredioDto = { id: number; nombre: string; ubicacion: string | null; areaHa: number | null; activo: boolean; version: number };
export type ParcelaDto = { id: number; predioId: number; codigo: string; areaHa: number | null; estado: EstadoParcela; version: number };

export const aPredio = (dto: PredioDto): Predio => ({
  id: dto.id,
  nombre: dto.nombre,
  ubicacion: dto.ubicacion ?? "",
  areaHa: dto.areaHa ?? 0,
  activo: dto.activo,
  version: dto.version,
});

export const aParcela = (dto: ParcelaDto): Parcela => ({
  id: dto.id,
  predioId: dto.predioId,
  codigo: dto.codigo,
  areaHa: dto.areaHa ?? 0,
  estado: dto.estado,
  version: dto.version,
});

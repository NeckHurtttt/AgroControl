import { apiFetch } from '../../api/apiClient';

export type TipoAlmacen = 'GALPON' | 'TANQUE' | 'CIUDAD' | 'OTRO';
export const TIPOS_ALMACEN: Record<TipoAlmacen, string> = { GALPON: 'Galpón', TANQUE: 'Tanque de combustible', CIUDAD: 'Depósito en la ciudad', OTRO: 'Otro' };

export interface Almacen { id: number; nombre: string; tipo: TipoAlmacen; principal: boolean; activo: boolean }
export interface StockAlmacen { insumoId: number; insumo: string; unidadMedida: string; categoria: string; almacenId: number; almacen: string; cantidad: number }
export interface Lote { id: number; insumoId: number; insumo: string; unidadMedida: string; almacen: string | null; codigo: string | null; vencimiento: string; cantidad: number; diasParaVencer: number }
export interface Receta { id: number; nombre: string; tipoLabor: string | null; cultivoId: number | null; notas: string | null; activa: boolean; items: { insumoId: number; insumo: string; unidadMedida: string; dosisPorHa: number }[] }
export interface Orden {
  laborId: number; tipoLabor: string; parcela: string; fechaPlan: string; estadoLabor: string; recetaId: number | null; receta: string | null;
  hectareas: number | null; instrucciones: string | null; recetaAplicada: boolean; firmadoPor: string | null; firmada: boolean; cerradaEn: string | null;
  lineas: { insumoId: number; insumo: string; unidadMedida: string; dosisPorHa: number; cantidad: number | null; stock: number }[];
}

const enviar = <T,>(url: string, method: string, body: unknown, sinSenal?: string) => apiFetch<T>(url, { method, body: JSON.stringify(body), sinSenal });

export const almacenService = {
  almacenes: (signal?: AbortSignal) => apiFetch<Almacen[]>('/almacenes', { signal }),
  crear: (nombre: string, tipo: TipoAlmacen) => enviar<Almacen>('/almacenes', 'POST', { nombre, tipo }),
  stock: (signal?: AbortSignal) => apiFetch<StockAlmacen[]>('/almacenes/stock', { signal }),
  traspasar: (data: { insumoId: number; desdeId: number; hastaId: number; cantidad: number }) => enviar('/almacenes/traspasos', 'POST', data),
  lotesPorVencer: (signal?: AbortSignal) => apiFetch<Lote[]>('/almacenes/lotes-por-vencer?dias=60', { signal }),
  recetas: (signal?: AbortSignal) => apiFetch<Receta[]>('/recetas', { signal }),
  guardarReceta: (id: number | null, data: { nombre: string; tipoLabor: string | null; notas: string | null; dosis: Record<number, number> }) =>
    enviar<Receta>(id ? `/recetas/${id}` : '/recetas', id ? 'PUT' : 'POST', data),
  orden: (laborId: number, signal?: AbortSignal) => apiFetch<Orden>(`/labores/${laborId}/orden`, { signal }),
  guardarOrden: (laborId: number, data: { recetaId: number | null; hectareas: number | null; instrucciones: string | null }) =>
    enviar<Orden>(`/labores/${laborId}/orden`, 'PUT', data),
  aplicarReceta: (laborId: number) => enviar<Orden>(`/labores/${laborId}/orden/aplicar-receta`, 'POST', {}, 'Aplicación de receta'),
  firmar: (laborId: number, firma: string, nombre: string) => enviar<Orden>(`/labores/${laborId}/orden/firma`, 'POST', { firma, nombre }, 'Firma de orden'),
  verFirma: (laborId: number, signal?: AbortSignal) => apiFetch<{ firma: string }>(`/labores/${laborId}/orden/firma`, { signal }),
};

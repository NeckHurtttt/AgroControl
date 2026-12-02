import { apiFetch, ApiError } from '../../api/apiClient';
import { API_URL } from '../../config/env';

export interface Aplicacion {
  fecha: string; labor: string; producto: string; categoria: 'SEMILLA' | 'FERTILIZANTE' | 'AGROQUIMICO' | string;
  principioActivo: string | null; cantidad: number; unidad: string; dosisPorHa: number | null; carenciaDias: number | null;
  diasHastaCosecha: number | null; carenciaOk: boolean | null;
}
export interface Etapa { fecha: string; tipo: string }
export interface Contenido {
  cultivo: string; variedad: string | null; empresa: string | null; predio: string | null; municipio: string | null; parcela: string | null;
  areaHa: number | null; latitud: number | null; longitud: number | null; siembra: string | null; cosechaDesde: string | null;
  cosechaHasta: string | null; cosechadoT: number | null; rendimientoTHa: number | null; humedadPct: number | null; impurezasPct: number | null;
  aplicaciones: Aplicacion[]; etapas: Etapa[];
}
export interface Resumen { aplicaciones: number; agroquimicos: number; diasDesdeUltimoAgroquimico: number | null; carenciaCumplida: boolean; sinCarenciaCargada: number }
export interface Verificacion { huella: string; intacto: boolean; visitas: number; emitido: string }
export interface OrigenPublico { codigo: string; toneladas: number | null; destino: string | null; contenido: Contenido; resumen: Resumen; verificacion: Verificacion }

export interface LoteOrigen {
  id: number; token: string; codigo: string; campanaId: number; toneladas: number | null; destino: string | null;
  mostrarEmpresa: boolean; mostrarUbicacion: boolean; activo: boolean; visitas: number; ultimaVisita: string | null; creadoEn: string; intacto: boolean;
}
export interface ProductoCampana { insumoId: number; nombre: string; categoria: string; principioActivo: string | null; carenciaDias: number | null }

const enviar = <T,>(url: string, method: string, body: unknown) => apiFetch<T>(url, { method, body: JSON.stringify(body) });

export const origenService = {
  lotes: (campanaId: number, signal?: AbortSignal) => apiFetch<LoteOrigen[]>(`/campanas/${campanaId}/origen`, { signal }),
  emitir: (campanaId: number, data: { toneladas: number | null; destino: string; mostrarEmpresa: boolean; mostrarUbicacion: boolean }) =>
    enviar<LoteOrigen>(`/campanas/${campanaId}/origen`, 'POST', data),
  activo: (id: number, activo: boolean) => enviar<LoteOrigen>(`/origen/lotes/${id}/activo`, 'POST', { activo }),
  productos: (campanaId: number, signal?: AbortSignal) => apiFetch<ProductoCampana[]>(`/campanas/${campanaId}/origen/productos`, { signal }),
  carencia: (insumoId: number, principioActivo: string, carenciaDias: number | null) =>
    enviar<ProductoCampana>(`/origen/insumos/${insumoId}/carencia`, 'PUT', { principioActivo, carenciaDias }),

  /** Sin token a propósito: quien escanea no tiene cuenta, y un usuario logueado de otra empresa tampoco debe filtrar. */
  async publico(token: string, signal?: AbortSignal): Promise<OrigenPublico> {
    const r = await fetch(`${API_URL}/publico/origen/${encodeURIComponent(token)}`, { signal });
    if (!r.ok) {
      const cuerpo = await r.json().catch(() => ({}));
      throw new ApiError(r.status, cuerpo.detail ?? 'No se pudo abrir este código.');
    }
    return r.json();
  },
};

/** Enlace que va en el QR. */
export const enlaceOrigen = (token: string) => `${window.location.origin}/o/${token}`;

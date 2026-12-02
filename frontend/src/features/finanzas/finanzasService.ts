import { apiFetch } from '../../api/apiClient';

export interface TipoCambio { fecha: string; bsPorUsd: number }
export interface Cuenta { id: number; proveedor: string; concepto: string; montoBs: number; pagadoBs: number; saldoBs: number; vence: string; vencida: boolean }
export interface PorPagar { cuentasBs: number; vencidoBs: number; contratistasBs: number; jornalesBs: number; totalBs: number }
export interface Venta { id: number; campanaId: number; comprador: string; fecha: string; toneladas: number; precioBsT: number; descuentosBs: number; netoBs: number; documento: string | null; cobrado: boolean }
export interface FilaComparativo {
  campanaId: number; campana: string; cultivo: string; inicio: string; estado: string; areaHa: number | null; costoTotalBs: number;
  costoPorHaBs: number | null; rendimientoTPorHa: number | null; costoPorToneladaBs: number | null; ingresoBs: number | null; margenBs: number | null; margenPorHaBs: number | null;
}
export interface Asiento { fecha: string; tipo: string; concepto: string; campana: string | null; montoBs: number }

const enviar = <T,>(url: string, method: string, body: unknown) => apiFetch<T>(url, { method, body: JSON.stringify(body) });

export const finanzasService = {
  tipoCambio: (signal?: AbortSignal) => apiFetch<TipoCambio>('/finanzas/tipo-cambio', { signal }),
  fijarTipoCambio: (bsPorUsd: number) => enviar<TipoCambio>('/finanzas/tipo-cambio', 'PUT', { bsPorUsd }),
  cuentas: (signal?: AbortSignal) => apiFetch<Cuenta[]>('/finanzas/cuentas', { signal }),
  porPagar: (signal?: AbortSignal) => apiFetch<PorPagar>('/finanzas/por-pagar', { signal }),
  crearCuenta: (data: { proveedor: string; concepto: string; montoBs: number; vence: string }) => enviar<Cuenta>('/finanzas/cuentas', 'POST', data),
  pagarCuenta: (id: number, montoBs: number) => enviar<Cuenta>(`/finanzas/cuentas/${id}/pagos`, 'POST', { montoBs }),
  ventas: (signal?: AbortSignal) => apiFetch<Venta[]>('/finanzas/ventas', { signal }),
  registrarVenta: (data: Record<string, unknown>) => enviar<Venta>('/finanzas/ventas', 'POST', data),
  cobrar: (id: number) => enviar<Venta>(`/finanzas/ventas/${id}/cobrar`, 'POST', {}),
  comparativo: (signal?: AbortSignal) => apiFetch<FilaComparativo[]>('/finanzas/comparativo', { signal }),
  libro: (desde: string, hasta: string, signal?: AbortSignal) => apiFetch<Asiento[]>(`/finanzas/libro?desde=${desde}&hasta=${hasta}`, { signal }),
};

const f0 = new Intl.NumberFormat('es-BO', { maximumFractionDigits: 0 });
export const bs = (v: number | null | undefined) => (v == null ? '—' : `Bs ${f0.format(v)}`);
export const usd = (v: number | null | undefined, tc: number | undefined) => (v == null || !tc ? '' : `US$ ${f0.format(v / tc)}`);

import { PARCELAS, PREDIOS } from "../data/demoData";
import { motivoRechazo, predioExiste, puedeEliminarPredio } from "../domain/reglas";
import type { Parcela, Predio } from "../models/agro";

export type AgroState = Readonly<{ predios: readonly Predio[]; parcelas: readonly Parcela[] }>;

export type AgroAction =
  | { type: "PREDIO_CREAR"; predio: Predio }
  | { type: "PREDIO_EDITAR"; predio: Predio }
  | { type: "PREDIO_ELIMINAR"; id: number }
  | { type: "PARCELA_CREAR"; parcela: Parcela }
  | { type: "PARCELA_EDITAR"; parcela: Parcela }
  | { type: "PARCELA_ELIMINAR"; id: number };

export const estadoInicial: AgroState = { predios: PREDIOS, parcelas: PARCELAS };

// Función pura: nunca modifica el estado recibido, devuelve uno nuevo (o el mismo si la acción no es válida).
export function agroReducer(state: AgroState, action: AgroAction): AgroState {
  switch (action.type) {
    case "PREDIO_CREAR":
      if (predioExiste(action.predio.id, state.predios)) return state;
      return { ...state, predios: [...state.predios, action.predio] };
    case "PREDIO_EDITAR":
      return { ...state, predios: state.predios.map((p) => (p.id === action.predio.id ? action.predio : p)) };
    case "PREDIO_ELIMINAR":
      if (!puedeEliminarPredio(action.id, state.parcelas)) return state;
      return { ...state, predios: state.predios.filter((p) => p.id !== action.id) };
    case "PARCELA_CREAR":
      if (state.parcelas.some((p) => p.id === action.parcela.id)) return state;
      if (motivoRechazo(action.parcela, state.predios, state.parcelas)) return state;
      return { ...state, parcelas: [...state.parcelas, action.parcela] };
    case "PARCELA_EDITAR": {
      const actual = state.parcelas.find((p) => p.id === action.parcela.id);
      if (!actual || motivoRechazo(action.parcela, state.predios, state.parcelas, actual)) return state;
      return { ...state, parcelas: state.parcelas.map((p) => (p.id === action.parcela.id ? action.parcela : p)) };
    }
    case "PARCELA_ELIMINAR":
      return { ...state, parcelas: state.parcelas.filter((p) => p.id !== action.id) };
  }
}

export const siguienteId = (registros: readonly { id: number }[]): number => Math.max(0, ...registros.map((r) => r.id)) + 1;

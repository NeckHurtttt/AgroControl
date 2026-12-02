import type { Parcela, Predio } from "../models/agro";
import type { ParcelaDatos, PredioDatos } from "./validaciones";

// Puertos: dicen QUÉ se puede hacer, no cómo. Los implementan los adaptadores REST de infra/http.
export interface PrediosRepositorio {
  listar(): Promise<Predio[]>;
  obtener(id: number): Promise<Predio>;
  crear(datos: PredioDatos): Promise<Predio>;
  editar(id: number, datos: PredioDatos, version: number): Promise<Predio>;
  eliminar(id: number): Promise<void>;
}

export interface ParcelasRepositorio {
  listar(predioId?: number): Promise<Parcela[]>;
  obtener(id: number): Promise<Parcela>;
  crear(datos: ParcelaDatos): Promise<Parcela>;
  editar(id: number, datos: ParcelaDatos, version: number): Promise<Parcela>;
  eliminar(id: number): Promise<void>;
}

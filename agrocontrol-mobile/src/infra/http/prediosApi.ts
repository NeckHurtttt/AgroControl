import type { PrediosRepositorio } from "../../domain/contratos";
import { aPredio, type PredioDto } from "./adaptadores";
import { conJson, pedir } from "./apiClient";

export const prediosApi: PrediosRepositorio = {
  listar: async () => (await pedir<PredioDto[]>("/api/predios")).map(aPredio),
  obtener: async (id) => aPredio(await pedir<PredioDto>(`/api/predios/${id}`)),
  crear: async (datos) => aPredio(await pedir<PredioDto>("/api/predios", conJson("POST", datos))),
  // version: si otro usuario guardó antes, el servidor responde 409
  editar: async (id, datos, version) => aPredio(await pedir<PredioDto>(`/api/predios/${id}`, conJson("PUT", { ...datos, version }))),
  eliminar: async (id) => {
    await pedir<null>(`/api/predios/${id}`, { method: "DELETE" });
  },
};

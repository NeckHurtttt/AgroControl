import type { ParcelasRepositorio } from "../../domain/contratos";
import { aParcela, type ParcelaDto } from "./adaptadores";
import { conJson, pedir } from "./apiClient";

export const parcelasApi: ParcelasRepositorio = {
  listar: async (predioId) =>
    (await pedir<ParcelaDto[]>(predioId ? `/api/parcelas?predioId=${predioId}` : "/api/parcelas")).map(aParcela),
  obtener: async (id) => aParcela(await pedir<ParcelaDto>(`/api/parcelas/${id}`)),
  crear: async (datos) => aParcela(await pedir<ParcelaDto>("/api/parcelas", conJson("POST", datos))),
  // Cambiar predioId mueve la parcela: el servidor valida que el destino exista, esté activo y no repita el código
  editar: async (id, datos, version) => aParcela(await pedir<ParcelaDto>(`/api/parcelas/${id}`, conJson("PUT", { ...datos, version }))),
  eliminar: async (id) => {
    await pedir<null>(`/api/parcelas/${id}`, { method: "DELETE" });
  },
};

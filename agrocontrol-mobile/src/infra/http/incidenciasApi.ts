import { File } from "expo-file-system";
import type { Incidencia } from "../../models/agro";
import { conJson, pedir } from "./apiClient";

export const TIPOS = ["PLAGA", "ENFERMEDAD", "MALEZA", "CLIMA", "MAQUINARIA", "RIEGO", "OTRO"] as const;
export type TipoIncidencia = (typeof TIPOS)[number];
export type FotoDto = { id: number; incidenciaId: number; tipoContenido: string; tamano: number; fecha: string };

export const incidenciasApi = {
  listar: () => pedir<Incidencia[]>("/api/incidencias"),
  crear: (datos: { parcelaId: number; descripcion: string; tipo: TipoIncidencia }) =>
    pedir<Incidencia>("/api/incidencias", conJson("POST", datos)),
  fotos: (id: number) => pedir<FotoDto[]>(`/api/incidencias/${id}/fotos`),
  // Multipart: fetch pone solo el Content-Type con su boundary, no hay que escribirlo a mano
  subirFoto: (id: number, uri: string) => {
    const cuerpo = new FormData();
    // El fetch de Expo no acepta { uri, name, type }: necesita un File, que lee los bytes y deduce el tipo.
    cuerpo.append("foto", new File(uri) as unknown as Blob);
    return pedir<FotoDto>(`/api/incidencias/${id}/fotos`, { method: "POST", body: cuerpo }, 30_000);
  },
};

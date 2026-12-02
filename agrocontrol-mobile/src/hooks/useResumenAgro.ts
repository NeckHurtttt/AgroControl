import { useAgro } from "../state/AgroContext";

// Estado derivado: se calcula en cada render a partir de la fuente, no se guarda aparte.
export function useResumenAgro() {
  const { predios, parcelas } = useAgro();
  return {
    predios: predios.length,
    parcelas: parcelas.length,
    sembradas: parcelas.filter((p) => p.estado === "EN_PRODUCCION").length,
  };
}

import { Package } from "lucide-react-native";
import { useState } from "react";
import { ListaConsulta } from "../../../components/ListaConsulta";
import { Fichas, Renglon } from "../../../components/ui";
import { useConsulta } from "../../../hooks/useConsulta";
import { gestionApi } from "../../../infra/http/gestionApi";
import { PALETTE } from "../../../theme/palette";

export default function Insumos() {
  const { datos, cargando, error, recargar } = useConsulta(gestionApi.insumos);
  const [filtro, setFiltro] = useState<"todos" | "bajos">("todos");
  const bajos = datos?.filter((i) => i.porAgotarse).length ?? 0;
  return (
    <ListaConsulta
      datos={datos && filtro === "bajos" ? datos.filter((i) => i.porAgotarse) : datos}
      cargando={cargando} error={error} recargar={recargar} vacio="No hay insumos para mostrar." clave={(i) => String(i.id)}
      cabecera={<Fichas opciones={[{ valor: "todos", texto: "Todos" }, { valor: "bajos", texto: `Por agotarse (${bajos})` }]} valor={filtro} alElegir={setFiltro} />}
      pintar={(i) => <Renglon icono={Package} color={i.porAgotarse ? PALETTE.inactivo : PALETTE.almacen} titulo={i.nombre} detalle={i.categoria} valor={`${i.stockActual} ${i.unidadMedida}`} alerta={i.porAgotarse ? `Por agotarse · mínimo ${i.stockMinimo}` : undefined} />}
    />
  );
}

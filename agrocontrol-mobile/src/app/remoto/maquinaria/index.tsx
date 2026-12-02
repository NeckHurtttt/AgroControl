import { Tractor } from "lucide-react-native";
import { ListaConsulta } from "../../../components/ListaConsulta";
import { Renglon } from "../../../components/ui";
import { useConsulta } from "../../../hooks/useConsulta";
import { gestionApi } from "../../../infra/http/gestionApi";
import { PALETTE } from "../../../theme/palette";

const AVISO = { OK: undefined, PRONTO: "Mantenimiento pronto", VENCIDO: "Mantenimiento vencido" } as const;

export default function Maquinaria() {
  const { datos, cargando, error, recargar } = useConsulta(gestionApi.maquinas);
  return (
    <ListaConsulta
      datos={datos} cargando={cargando} error={error} recargar={recargar} vacio="No hay máquinas registradas." clave={(m) => String(m.id)}
      pintar={(m) => <Renglon icono={Tractor} color={PALETTE.almacen} titulo={m.nombre} detalle={[m.tipo, m.marca, m.modelo].filter(Boolean).join(" · ")} valor={`${m.horometro} h`} alerta={AVISO[m.estadoMantenimiento]} />}
    />
  );
}

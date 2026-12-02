import { Wallet } from "lucide-react-native";
import { View } from "react-native";
import { ListaConsulta } from "../../../components/ListaConsulta";
import { Dato, Renglon, Tarjeta, estilos } from "../../../components/ui";
import { bs } from "../../../domain/gestion";
import { useConsulta } from "../../../hooks/useConsulta";
import { gestionApi } from "../../../infra/http/gestionApi";

const consultar = async () => {
  const [porPagar, campanas] = await Promise.all([gestionApi.porPagar(), gestionApi.comparativo()]);
  return { porPagar, campanas };
};

export default function Finanzas() {
  const { datos, cargando, error, recargar } = useConsulta(consultar);
  return (
    <ListaConsulta
      datos={datos?.campanas ?? null} cargando={cargando} error={error} recargar={recargar} vacio="No hay campañas para comparar." clave={(c) => String(c.campanaId)}
      cabecera={datos && (
        <View style={estilos.bloque}>
          <Tarjeta>
            <Dato etiqueta="Total por pagar" valor={bs(datos.porPagar.totalBs)} />
            <Dato etiqueta="Cuentas" valor={bs(datos.porPagar.cuentasBs)} />
            <Dato etiqueta="Vencido" valor={bs(datos.porPagar.vencidoBs)} />
            <Dato etiqueta="Contratistas" valor={bs(datos.porPagar.contratistasBs)} />
            <Dato etiqueta="Jornales" valor={bs(datos.porPagar.jornalesBs)} />
          </Tarjeta>
        </View>
      )}
      pintar={(c) => (
        <Renglon icono={Wallet} color="#2B6CB0" titulo={c.campana} detalle={c.estado.replaceAll("_", " ")}>
          <Dato etiqueta="Costo" valor={bs(c.costoTotalBs)} />
          <Dato etiqueta="Costo por hectárea" valor={bs(c.costoPorHaBs)} />
          <Dato etiqueta="Rendimiento" valor={c.rendimientoTPorHa === null ? "—" : `${c.rendimientoTPorHa} t/ha`} />
          <Dato etiqueta="Margen" valor={bs(c.margenBs)} />
        </Renglon>
      )}
    />
  );
}

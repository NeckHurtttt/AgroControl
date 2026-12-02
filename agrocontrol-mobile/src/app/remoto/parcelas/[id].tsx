import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback } from "react";
import { Alert, Text } from "react-native";
import { Aviso, Boton, Dato, EstadoConsulta, NoDisponible, Pantalla, Tarjeta, estilos } from "../../../components/ui";
import { useConsulta } from "../../../hooks/useConsulta";
import { useEnvio } from "../../../hooks/useEnvio";
import { parcelasApi } from "../../../infra/http/parcelasApi";
import { prediosApi } from "../../../infra/http/prediosApi";
import { useAuth } from "../../../state/AuthContext";
import { visualParcela } from "../../../theme/estados";
import { leerId } from "../../../utils/rutas";

export default function ParcelaRemota() {
  const router = useRouter();
  const { esAdmin } = useAuth();
  const texto = useLocalSearchParams<{ id: string }>().id;
  const id = leerId(texto);
  const consultar = useCallback(async () => {
    if (id === null) return null;
    const parcela = await parcelasApi.obtener(id);
    return { parcela, predio: await prediosApi.obtener(parcela.predioId) };
  }, [id]);
  const { datos, cargando, error, recargar } = useConsulta(consultar);
  const borrado = useEnvio();

  if (id === null) return <NoDisponible mensaje={`"${texto}" no es un identificador válido.`} alVolver={() => router.replace("/remoto/parcelas")} />;

  const eliminar = () =>
    Alert.alert("Eliminar parcela", `¿Eliminar ${datos?.parcela.codigo} del servidor?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: () =>
          void borrado.enviar(async () => {
            await parcelasApi.eliminar(id);
            router.back();
          }),
      },
    ]);

  return (
    <Pantalla>
      <EstadoConsulta cargando={cargando && !datos} error={error} alReintentar={recargar} />
      {datos && (
        <>
          <Text style={estilos.titulo}>Parcela {datos.parcela.codigo}</Text>
          <Tarjeta>
          <Dato etiqueta="ID" valor={`${datos.parcela.id} · versión ${datos.parcela.version}`} />
          <Dato etiqueta="Predio" valor={datos.predio.nombre} />
          <Dato etiqueta="Área" valor={`${datos.parcela.areaHa} ha`} />
          <Dato etiqueta="Estado" valor={visualParcela(datos.parcela.estado).texto} />
          </Tarjeta>
          {borrado.error && <Aviso tipo="error" texto={borrado.error} />}
          {esAdmin && (
            <>
              <Boton texto="Editar o mover de predio" alPulsar={() => router.push({ pathname: "/remoto/parcelas/editar/[id]", params: { id: String(id) } })} />
              <Boton tipo="peligro" texto="Eliminar parcela" ocupado={borrado.enviando} alPulsar={eliminar} />
            </>
          )}
        </>
      )}
    </Pantalla>
  );
}

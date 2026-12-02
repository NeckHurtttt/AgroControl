import { useLocalSearchParams, useRouter } from "expo-router";
import { Alert, Text } from "react-native";
import { Boton, Dato, NoDisponible, Pantalla, Tarjeta, estilos } from "../../components/ui";
import { useAgro } from "../../state/AgroContext";
import { visualParcela } from "../../theme/estados";
import { leerId } from "../../utils/rutas";

export default function ParcelaLocal() {
  const router = useRouter();
  const texto = useLocalSearchParams<{ id: string }>().id;
  const id = leerId(texto);
  const { predios, parcelas, dispatch } = useAgro();
  const parcela = parcelas.find((p) => p.id === id);

  if (id === null) return <NoDisponible mensaje={`"${texto}" no es un identificador válido.`} alVolver={() => router.replace("/parcelas")} />;
  if (!parcela) return <NoDisponible mensaje={`No existe la parcela ${id} en los datos locales.`} alVolver={() => router.replace("/parcelas")} />;

  const eliminar = () =>
    Alert.alert("Eliminar parcela", `¿Eliminar ${parcela.codigo}?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: () => {
          router.back();
          dispatch({ type: "PARCELA_ELIMINAR", id: parcela.id });
        },
      },
    ]);

  return (
    <Pantalla>
      <Text style={estilos.titulo}>Parcela {parcela.codigo}</Text>
      <Tarjeta>
      <Dato etiqueta="Predio" valor={predios.find((p) => p.id === parcela.predioId)?.nombre ?? "Desconocido"} />
      <Dato etiqueta="Área" valor={`${parcela.areaHa} ha`} />
      <Dato etiqueta="Estado" valor={visualParcela(parcela.estado).texto} />
      </Tarjeta>
      <Boton texto="Editar o mover de predio" alPulsar={() => router.push({ pathname: "/parcelas/editar/[id]", params: { id: String(parcela.id) } })} />
      <Boton tipo="peligro" texto="Eliminar parcela" alPulsar={eliminar} />
    </Pantalla>
  );
}

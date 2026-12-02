import { useRouter } from "expo-router";
import { TriangleAlert } from "lucide-react-native";
import { FlatList, View } from "react-native";
import { EmptyState } from "../../../components/EmptyState";
import { Flotante, EstadoConsulta, Renglon, estilos } from "../../../components/ui";
import { useConsulta } from "../../../hooks/useConsulta";
import { incidenciasApi } from "../../../infra/http/incidenciasApi";
import { PALETTE } from "../../../theme/palette";

export default function Incidencias() {
  const router = useRouter();
  const { datos, cargando, error, recargar } = useConsulta(incidenciasApi.listar);
  return (
    <View style={estilos.flex}>
    <FlatList
      data={datos ?? []}
      keyExtractor={(i) => String(i.id)}
      contentContainerStyle={estilos.lista}
      refreshing={cargando && datos !== null}
      onRefresh={recargar}
      ListHeaderComponent={
        <View style={estilos.cabeceraLista}>
          <EstadoConsulta cargando={cargando && !datos} error={error} alReintentar={recargar} />
        </View>
      }
      ListEmptyComponent={datos ? <EmptyState mensaje="No hay incidencias." /> : undefined}
      renderItem={({ item }) => (
        <Renglon
          icono={TriangleAlert}
          color={item.estado === "RESUELTA" ? PALETTE.acento : PALETTE.disponible}
          titulo={item.descripcion}
          detalle={`${item.estado.replaceAll("_", " ")} · ${item.fecha.slice(0, 10)}`}
          alPulsar={() => router.push({ pathname: "/remoto/incidencias/[id]", params: { id: String(item.id) } })}
        />
      )}
    />
      <Flotante texto="Nueva incidencia" alPulsar={() => router.push("/remoto/incidencias/nueva")} />
    </View>
  );
}

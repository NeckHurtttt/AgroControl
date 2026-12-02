import { useRouter } from "expo-router";
import { FlatList, Pressable, Text, View } from "react-native";
import { EmptyState } from "../../../components/EmptyState";
import { Boton, EstadoConsulta, estilos } from "../../../components/ui";
import { useConsulta } from "../../../hooks/useConsulta";
import { incidenciasApi } from "../../../infra/http/incidenciasApi";

export default function Incidencias() {
  const router = useRouter();
  const { datos, cargando, error, recargar } = useConsulta(incidenciasApi.listar);
  return (
    <FlatList
      data={datos ?? []}
      keyExtractor={(i) => String(i.id)}
      contentContainerStyle={estilos.lista}
      refreshing={cargando && datos !== null}
      onRefresh={recargar}
      ListHeaderComponent={
        <View style={estilos.cabeceraLista}>
          <Boton texto="Nueva incidencia" alPulsar={() => router.push("/remoto/incidencias/nueva")} />
          <EstadoConsulta cargando={cargando && !datos} error={error} alReintentar={recargar} />
        </View>
      }
      ListEmptyComponent={datos ? <EmptyState mensaje="No hay incidencias." /> : undefined}
      renderItem={({ item }) => (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Fotos de: ${item.descripcion}`}
          style={[estilos.opcion, { paddingVertical: 12 }]}
          onPress={() => router.push({ pathname: "/remoto/incidencias/[id]", params: { id: String(item.id) } })}
        >
          <Text style={estilos.dato}>{item.descripcion}</Text>
          <Text style={estilos.texto}>{item.estado.replaceAll("_", " ")} · {item.fecha.slice(0, 10)}</Text>
        </Pressable>
      )}
    />
  );
}

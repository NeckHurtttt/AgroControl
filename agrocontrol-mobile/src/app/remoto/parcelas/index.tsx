import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, View } from "react-native";
import { EmptyState } from "../../../components/EmptyState";
import { ParcelaCard } from "../../../components/ParcelaCard";
import { Flotante, EstadoConsulta, Fichas, estilos } from "../../../components/ui";
import { useConsulta } from "../../../hooks/useConsulta";
import { parcelasApi } from "../../../infra/http/parcelasApi";
import { prediosApi } from "../../../infra/http/prediosApi";
import { useAuth } from "../../../state/AuthContext";

export default function ParcelasRemotas() {
  const router = useRouter();
  const { esAdmin } = useAuth();
  const [filtro, setFiltro] = useState<number | null>(null);
  // Al cambiar el filtro cambia la consulta: GET /api/parcelas?predioId=…
  const consultar = useCallback(async () => {
    const [predios, parcelas] = await Promise.all([prediosApi.listar(), parcelasApi.listar(filtro ?? undefined)]);
    return { predios, parcelas, filtro };
  }, [filtro]);
  const { datos, cargando, error, recargar } = useConsulta(consultar);
  // Mientras llega la respuesta del filtro nuevo no se muestran las parcelas del anterior
  const alDia = datos !== null && datos.filtro === filtro;
  return (
    <View style={estilos.flex}>
    <FlatList
      data={alDia ? datos.parcelas : []}
      keyExtractor={(p) => String(p.id)}
      contentContainerStyle={estilos.lista}
      refreshing={cargando && alDia}
      onRefresh={recargar}
      ListHeaderComponent={
        <View style={estilos.cabeceraLista}>
          <Fichas opciones={[{ valor: 0, texto: "Todos" }, ...(datos?.predios ?? []).map((p) => ({ valor: p.id, texto: p.nombre }))]} valor={filtro ?? 0} alElegir={(v) => setFiltro(v || null)} />
          <EstadoConsulta cargando={cargando && !alDia} error={error} alReintentar={recargar} />
        </View>
      }
      ListEmptyComponent={alDia ? <EmptyState mensaje="No hay parcelas para mostrar." /> : undefined}
      renderItem={({ item }) => (
        <ParcelaCard
          parcela={item}
          nombrePredio={datos?.predios.find((p) => p.id === item.predioId)?.nombre ?? "Desconocido"}
          alSeleccionar={(id) => router.push({ pathname: "/remoto/parcelas/[id]", params: { id: String(id) } })}
        />
      )}
    />
      {esAdmin && <Flotante texto="Nueva parcela" alPulsar={() => router.push("/remoto/parcelas/nuevo")} />}
    </View>
  );
}

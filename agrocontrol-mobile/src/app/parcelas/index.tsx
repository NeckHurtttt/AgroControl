import { useRouter } from "expo-router";
import { useState } from "react";
import { FlatList, View } from "react-native";
import { EmptyState } from "../../components/EmptyState";
import { ParcelaCard } from "../../components/ParcelaCard";
import { Boton, Opcion, estilos } from "../../components/ui";
import { parcelasDe } from "../../domain/reglas";
import { useAgro } from "../../state/AgroContext";

export default function ParcelasLocales() {
  const router = useRouter();
  const { predios, parcelas } = useAgro();
  const [filtro, setFiltro] = useState<number | null>(null);
  // Derivado: no se guarda una segunda lista filtrada que pueda quedar vieja
  const visibles = filtro === null ? parcelas : parcelasDe(filtro, parcelas);
  return (
    <FlatList
      data={visibles}
      keyExtractor={(p) => String(p.id)}
      contentContainerStyle={estilos.lista}
      ListHeaderComponent={
        <View style={estilos.cabeceraLista}>
          <Boton texto="Nueva parcela" alPulsar={() => router.push("/parcelas/nuevo")} />
          <Opcion texto="Todos los predios" elegida={filtro === null} alElegir={() => setFiltro(null)} />
          {predios.map((p) => (
            <Opcion key={p.id} texto={`${p.nombre} (${parcelasDe(p.id, parcelas).length})`} elegida={filtro === p.id} alElegir={() => setFiltro(p.id)} />
          ))}
        </View>
      }
      ListEmptyComponent={<EmptyState mensaje="Este predio no tiene parcelas." />}
      renderItem={({ item }) => (
        <ParcelaCard
          parcela={item}
          nombrePredio={predios.find((p) => p.id === item.predioId)?.nombre ?? "Desconocido"}
          alSeleccionar={(id) => router.push({ pathname: "/parcelas/[id]", params: { id: String(id) } })}
        />
      )}
    />
  );
}

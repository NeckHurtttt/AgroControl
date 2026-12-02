import { useRouter } from "expo-router";
import { FlatList } from "react-native";
import { EmptyState } from "../../components/EmptyState";
import { PredioCard } from "../../components/PredioCard";
import { Boton, estilos } from "../../components/ui";
import { parcelasDe } from "../../domain/reglas";
import { useAgro } from "../../state/AgroContext";

export default function PrediosLocales() {
  const router = useRouter();
  const { predios, parcelas } = useAgro();
  return (
    <FlatList
      data={predios}
      keyExtractor={(p) => String(p.id)}
      contentContainerStyle={estilos.lista}
      ListHeaderComponent={<Boton texto="Nuevo predio" alPulsar={() => router.push("/predios/nuevo")} />}
      ListEmptyComponent={<EmptyState mensaje="No hay predios." />}
      renderItem={({ item }) => (
        <PredioCard
          predio={item}
          cantidadParcelas={parcelasDe(item.id, parcelas).length}
          alSeleccionar={(id) => router.push({ pathname: "/predios/[id]", params: { id: String(id) } })}
        />
      )}
    />
  );
}

import type { ReactElement } from "react";
import { FlatList, View } from "react-native";
import { EmptyState } from "./EmptyState";
import { EstadoConsulta, estilos } from "./ui";

type Props<T> = {
  datos: readonly T[] | null; cargando: boolean; error: string | null; recargar: () => void;
  vacio: string; clave: (item: T) => string; pintar: (item: T) => ReactElement; cabecera?: ReactElement | null;
};

// Lista con los cuatro estados de una consulta: cargando, error con reintento, vacía y con datos.
export function ListaConsulta<T>({ datos, cargando, error, recargar, vacio, clave, pintar, cabecera }: Props<T>) {
  return (
    <FlatList
      data={datos ?? []}
      keyExtractor={clave}
      contentContainerStyle={estilos.lista}
      refreshing={cargando && datos !== null}
      onRefresh={recargar}
      ListHeaderComponent={
        <View style={estilos.cabeceraLista}>
          <EstadoConsulta cargando={cargando && !datos} error={error} alReintentar={recargar} />
          {datos ? cabecera : null}
        </View>
      }
      ListEmptyComponent={datos ? <EmptyState mensaje={vacio} /> : undefined}
      renderItem={({ item }) => pintar(item)}
    />
  );
}

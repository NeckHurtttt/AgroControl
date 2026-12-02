import { useLocalSearchParams, useRouter } from "expo-router";
import { Alert, Text } from "react-native";
import { EmptyState } from "../../components/EmptyState";
import { ParcelaCard } from "../../components/ParcelaCard";
import { Boton, Dato, NoDisponible, Pantalla, Tarjeta, estilos } from "../../components/ui";
import { parcelasDe, puedeEliminarPredio } from "../../domain/reglas";
import { useAgro } from "../../state/AgroContext";
import { leerId } from "../../utils/rutas";

export default function PredioLocal() {
  const router = useRouter();
  const texto = useLocalSearchParams<{ id: string }>().id;
  const id = leerId(texto);
  const { predios, parcelas, dispatch } = useAgro();
  const predio = predios.find((p) => p.id === id);

  if (id === null) return <NoDisponible mensaje={`"${texto}" no es un identificador válido.`} alVolver={() => router.replace("/predios")} />;
  if (!predio) return <NoDisponible mensaje={`No existe el predio ${id} en los datos locales.`} alVolver={() => router.replace("/predios")} />;

  const hijas = parcelasDe(predio.id, parcelas);
  const eliminar = () => {
    if (!puedeEliminarPredio(predio.id, parcelas)) {
      Alert.alert("No se puede eliminar", "El predio tiene parcelas. Muévalas o elimínelas primero.");
      return;
    }
    Alert.alert("Eliminar predio", `¿Eliminar ${predio.nombre}?`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Eliminar",
        style: "destructive",
        onPress: () => {
          router.back();
          dispatch({ type: "PREDIO_ELIMINAR", id: predio.id });
        },
      },
    ]);
  };

  return (
    <Pantalla>
      <Text style={estilos.titulo}>{predio.nombre}</Text>
      <Tarjeta>
      <Dato etiqueta="Ubicación" valor={predio.ubicacion || "Sin ubicación"} />
      <Dato etiqueta="Área" valor={`${predio.areaHa} ha`} />
      <Dato etiqueta="Estado" valor={predio.activo ? "Activo" : "Inactivo"} />
      </Tarjeta>
      <Text style={estilos.subtitulo}>Parcelas ({hijas.length})</Text>
      {hijas.length === 0 && <EmptyState mensaje="Este predio todavía no tiene parcelas." />}
      {hijas.map((p) => (
        <ParcelaCard key={p.id} parcela={p} nombrePredio={predio.nombre} alSeleccionar={(hija) => router.push({ pathname: "/parcelas/[id]", params: { id: String(hija) } })} />
      ))}
      <Boton texto="Agregar parcela" alPulsar={() => router.push({ pathname: "/parcelas/nuevo", params: { predioId: String(predio.id) } })} />
      <Boton tipo="borde" texto="Editar predio" alPulsar={() => router.push({ pathname: "/predios/editar/[id]", params: { id: String(predio.id) } })} />
      <Boton tipo="peligro" texto="Eliminar predio" alPulsar={eliminar} />
    </Pantalla>
  );
}

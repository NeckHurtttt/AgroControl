import { useLocalSearchParams, useRouter } from "expo-router";
import { PredioForm } from "../../../components/PredioForm";
import { NoDisponible, Pantalla } from "../../../components/ui";
import { useAgro } from "../../../state/AgroContext";
import { leerId } from "../../../utils/rutas";

export default function EditarPredioLocal() {
  const router = useRouter();
  const id = leerId(useLocalSearchParams<{ id: string }>().id);
  const { predios, dispatch } = useAgro();
  const predio = predios.find((p) => p.id === id);
  if (!predio) return <NoDisponible mensaje="No existe ese predio en los datos locales." alVolver={() => router.replace("/predios")} />;
  return (
    <Pantalla>
      <PredioForm
        key={predio.id}
        inicial={predio}
        textoBoton="Guardar cambios"
        alGuardar={async (datos) => {
          dispatch({ type: "PREDIO_EDITAR", predio: { ...predio, ...datos } });
          router.back();
        }}
      />
    </Pantalla>
  );
}

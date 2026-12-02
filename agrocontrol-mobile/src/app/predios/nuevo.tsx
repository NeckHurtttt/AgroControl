import { useRouter } from "expo-router";
import { PredioForm } from "../../components/PredioForm";
import { Pantalla } from "../../components/ui";
import { useAgro } from "../../state/AgroContext";
import { siguienteId } from "../../state/agroReducer";

export default function NuevoPredioLocal() {
  const router = useRouter();
  const { predios, dispatch } = useAgro();
  return (
    <Pantalla>
      <PredioForm
        textoBoton="Guardar en memoria"
        alGuardar={async (datos) => {
          dispatch({ type: "PREDIO_CREAR", predio: { id: siguienteId(predios), ...datos } });
          router.back();
        }}
      />
    </Pantalla>
  );
}

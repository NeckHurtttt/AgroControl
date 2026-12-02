import { useLocalSearchParams, useRouter } from "expo-router";
import { ParcelaForm } from "../../components/ParcelaForm";
import { Pantalla } from "../../components/ui";
import { motivoRechazo } from "../../domain/reglas";
import { useAgro } from "../../state/AgroContext";
import { siguienteId } from "../../state/agroReducer";
import { leerId } from "../../utils/rutas";

export default function NuevaParcelaLocal() {
  const router = useRouter();
  const predioInicial = leerId(useLocalSearchParams<{ predioId?: string }>().predioId);
  const { predios, parcelas, dispatch } = useAgro();
  return (
    <Pantalla>
      <ParcelaForm
        predios={predios}
        predioInicial={predioInicial}
        textoBoton="Guardar en memoria"
        alGuardar={async (datos) => {
          const motivo = motivoRechazo(datos, predios, parcelas);
          if (motivo) throw new Error(motivo);
          dispatch({ type: "PARCELA_CREAR", parcela: { id: siguienteId(parcelas), ...datos, estado: "DISPONIBLE" } });
          router.back();
        }}
      />
    </Pantalla>
  );
}

import { useLocalSearchParams, useRouter } from "expo-router";
import { ParcelaForm } from "../../../components/ParcelaForm";
import { NoDisponible, Pantalla } from "../../../components/ui";
import { motivoRechazo } from "../../../domain/reglas";
import { useAgro } from "../../../state/AgroContext";
import { leerId } from "../../../utils/rutas";

export default function EditarParcelaLocal() {
  const router = useRouter();
  const id = leerId(useLocalSearchParams<{ id: string }>().id);
  const { predios, parcelas, dispatch } = useAgro();
  const parcela = parcelas.find((p) => p.id === id);
  if (!parcela) return <NoDisponible mensaje="No existe esa parcela en los datos locales." alVolver={() => router.replace("/parcelas")} />;
  return (
    <Pantalla>
      <ParcelaForm
        key={parcela.id}
        predios={predios}
        inicial={parcela}
        textoBoton="Guardar cambios"
        alGuardar={async (datos) => {
          const motivo = motivoRechazo(datos, predios, parcelas, parcela);
          if (motivo) throw new Error(motivo);
          dispatch({ type: "PARCELA_EDITAR", parcela: { ...parcela, ...datos } });
          router.back();
        }}
      />
    </Pantalla>
  );
}

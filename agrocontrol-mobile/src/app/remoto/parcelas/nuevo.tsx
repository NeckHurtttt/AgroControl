import { useLocalSearchParams, useRouter } from "expo-router";
import { ParcelaForm } from "../../../components/ParcelaForm";
import { EstadoConsulta, Pantalla } from "../../../components/ui";
import { useConsulta } from "../../../hooks/useConsulta";
import { parcelasApi } from "../../../infra/http/parcelasApi";
import { prediosApi } from "../../../infra/http/prediosApi";
import { leerId } from "../../../utils/rutas";

export default function NuevaParcelaRemota() {
  const router = useRouter();
  const predioInicial = leerId(useLocalSearchParams<{ predioId?: string }>().predioId);
  const { datos: predios, cargando, error, recargar } = useConsulta(prediosApi.listar, { vivo: false });
  return (
    <Pantalla>
      <EstadoConsulta cargando={cargando && !predios} error={error} alReintentar={recargar} />
      {predios && (
        <ParcelaForm
          predios={predios}
          predioInicial={predioInicial}
          textoBoton="Guardar en el servidor"
          alGuardar={async (datos) => {
            await parcelasApi.crear(datos);
            router.back();
          }}
        />
      )}
    </Pantalla>
  );
}

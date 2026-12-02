import { useLocalSearchParams, useRouter } from "expo-router";
import { PredioForm } from "../../../components/PredioForm";
import { Aviso, EstadoConsulta, NoDisponible, Pantalla } from "../../../components/ui";
import { useConsulta } from "../../../hooks/useConsulta";
import { dejarPendiente, listarCache } from "../../../offline/cache";
import { leerId } from "../../../utils/rutas";

export default function EditarSinConexion() {
  const router = useRouter();
  const id = leerId(useLocalSearchParams<{ id: string }>().id);
  const { datos, cargando, error, recargar } = useConsulta(listarCache);
  const predio = datos?.find((p) => p.id === id);
  if (id === null || (datos && !predio)) return <NoDisponible mensaje="Ese predio no está en la copia local." alVolver={() => router.replace("/remoto/offline")} />;
  return (
    <Pantalla>
      <EstadoConsulta cargando={cargando && !datos} error={error} alReintentar={recargar} />
      <Aviso texto="Se guarda en el teléfono como PENDIENTE. El servidor no cambia hasta sincronizar." />
      {predio && (
        <PredioForm
          inicial={predio}
          textoBoton="Dejar pendiente"
          alGuardar={async (nuevos) => {
            await dejarPendiente(predio.id, nuevos, predio.version);
            router.back();
          }}
        />
      )}
    </Pantalla>
  );
}

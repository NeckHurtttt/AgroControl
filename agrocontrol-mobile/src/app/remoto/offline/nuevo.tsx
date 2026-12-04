import { useRouter } from "expo-router";
import { PredioForm } from "../../../components/PredioForm";
import { Aviso, Pantalla } from "../../../components/ui";
import { crearPendiente } from "../../../offline/cache";

// Alta sin conexión: se guarda en SQLite con su Idempotency-Key. El servidor la crea al sincronizar, una sola vez.
export default function NuevoSinConexion() {
  const router = useRouter();
  return (
    <Pantalla>
      <Aviso texto="Se guarda en el teléfono como ALTA PENDIENTE. El predio no existe en el servidor hasta sincronizar." />
      <PredioForm
        textoBoton="Dejar pendiente"
        alGuardar={async (datos) => {
          await crearPendiente(datos);
          router.back();
        }}
      />
    </Pantalla>
  );
}

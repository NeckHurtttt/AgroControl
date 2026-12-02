import { useRouter } from "expo-router";
import { PredioForm } from "../../../components/PredioForm";
import { Pantalla } from "../../../components/ui";
import { prediosApi } from "../../../infra/http/prediosApi";

export default function NuevoPredioRemoto() {
  const router = useRouter();
  return (
    <Pantalla>
      <PredioForm
        textoBoton="Guardar en el servidor"
        alGuardar={async (datos) => {
          const creado = await prediosApi.crear(datos); // si falla, lanza error y el formulario conserva lo escrito
          router.replace({ pathname: "/remoto/predios/[id]", params: { id: String(creado.id) } });
        }}
      />
    </Pantalla>
  );
}

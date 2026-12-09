import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { ConflictoEdicion } from "../../../../components/ConflictoEdicion";
import { PredioForm } from "../../../../components/PredioForm";
import type { PredioDatos } from "../../../../domain/validaciones";
import { quienCambio } from "../../../../hooks/novedades";
import { esConflicto } from "../../../../infra/http/errores";
import { EstadoConsulta, NoDisponible, Pantalla } from "../../../../components/ui";
import { useConsulta } from "../../../../hooks/useConsulta";
import { prediosApi } from "../../../../infra/http/prediosApi";
import { leerId } from "../../../../utils/rutas";

export default function EditarPredioRemoto() {
  const router = useRouter();
  const id = leerId(useLocalSearchParams<{ id: string }>().id);
  const consultar = useCallback(async () => (id === null ? null : prediosApi.obtener(id)), [id]);
  const { datos: predio, cargando, error, recargar } = useConsulta(consultar, { vivo: false });
  const [pendiente, setPendiente] = useState<PredioDatos | null>(null); // lo mío, rechazado con 409
  if (id === null) return <NoDisponible mensaje="Identificador no válido." alVolver={() => router.replace("/remoto/predios")} />;
  return (
    <Pantalla>
      <EstadoConsulta cargando={cargando && !predio} error={error} alReintentar={recargar} />
      {predio && pendiente && (
        <ConflictoEdicion
          que="este predio"
          quien={quienCambio("PREDIO", predio.id)}
          alVerSuyos={() => {
            setPendiente(null);
            recargar(); // trae la versión nueva y el formulario se vuelve a llenar con ella
          }}
          alGuardarMio={async () => {
            const actual = await prediosApi.obtener(predio.id);
            await prediosApi.editar(predio.id, pendiente, actual.version ?? 0);
            router.back();
          }}
        />
      )}
      {predio && (
        // key con la versión: si al recargar cambió en el servidor, el formulario se vuelve a llenar
        <PredioForm
          key={`${predio.id}-${predio.version}`}
          inicial={predio}
          textoBoton="Guardar cambios"
          alGuardar={async (datos) => {
            try {
              await prediosApi.editar(predio.id, datos, predio.version ?? 0);
            } catch (e) {
              if (!esConflicto(e)) throw e;
              setPendiente(datos); // no se pierde: el usuario decide en el panel
              return;
            }
            router.back(); // el detalle vuelve a consultar al recuperar el foco
          }}
        />
      )}
    </Pantalla>
  );
}

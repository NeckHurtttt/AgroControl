import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback } from "react";
import { ParcelaForm } from "../../../../components/ParcelaForm";
import { EstadoConsulta, NoDisponible, Pantalla } from "../../../../components/ui";
import { useConsulta } from "../../../../hooks/useConsulta";
import { parcelasApi } from "../../../../infra/http/parcelasApi";
import { prediosApi } from "../../../../infra/http/prediosApi";
import { leerId } from "../../../../utils/rutas";

export default function EditarParcelaRemota() {
  const router = useRouter();
  const id = leerId(useLocalSearchParams<{ id: string }>().id);
  const consultar = useCallback(async () => {
    if (id === null) return null;
    const [parcela, predios] = await Promise.all([parcelasApi.obtener(id), prediosApi.listar()]);
    return { parcela, predios };
  }, [id]);
  const { datos, cargando, error, recargar } = useConsulta(consultar, { vivo: false });
  if (id === null) return <NoDisponible mensaje="Identificador no válido." alVolver={() => router.replace("/remoto/parcelas")} />;
  return (
    <Pantalla>
      <EstadoConsulta cargando={cargando && !datos} error={error} alReintentar={recargar} />
      {datos && (
        <ParcelaForm
          key={`${datos.parcela.id}-${datos.parcela.version}`}
          predios={datos.predios}
          inicial={datos.parcela}
          textoBoton="Guardar cambios"
          alGuardar={async (nuevos) => {
            // Sin actualización optimista: solo se vuelve atrás cuando el servidor confirma
            await parcelasApi.editar(datos.parcela.id, nuevos, datos.parcela.version ?? 0);
            router.back();
          }}
        />
      )}
    </Pantalla>
  );
}

import { useLocalSearchParams, useRouter } from "expo-router";
import { PredioDetalle } from "../../../components/PredioDetalle";
import { EstadoConsulta, NoDisponible, Pantalla } from "../../../components/ui";
import { parcelasDe } from "../../../domain/reglas";
import { useConsulta } from "../../../hooks/useConsulta";
import { cargarCampo } from "../../../infra/http/campoApi";
import { armarDetalle } from "../../../logic/detalleParcela";
import { leerId } from "../../../utils/rutas";

export default function FichaPredio() {
  const router = useRouter();
  const id = leerId(useLocalSearchParams<{ id: string }>().id);
  const { datos, cargando, error, recargar } = useConsulta(cargarCampo);
  const predio = datos?.predios.find((p) => p.id === id);
  if (id === null || (datos && !predio)) {
    return <NoDisponible mensaje="No existe ese predio en el servidor." alVolver={() => router.replace("/remoto/campo")} />;
  }
  return (
    <Pantalla>
      <EstadoConsulta cargando={cargando && !datos} error={error} alReintentar={recargar} />
      {datos && predio && <PredioDetalle predio={predio} parcelas={parcelasDe(predio.id, datos.parcelas)} detalleDe={(p) => armarDetalle(p, datos)} />}
    </Pantalla>
  );
}

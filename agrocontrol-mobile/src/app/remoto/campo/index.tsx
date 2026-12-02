import { useRouter } from "expo-router";
import { useState } from "react";
import { RefreshControl, ScrollView, View } from "react-native";
import { MetricCard } from "../../../components/MetricCard";
import { ParcelaCard } from "../../../components/ParcelaCard";
import { PredioCard } from "../../../components/PredioCard";
import { ResumenCampo } from "../../../components/ResumenCampo";
import { TabSelector } from "../../../components/TabSelector";
import { EstadoConsulta, estilos } from "../../../components/ui";
import { parcelasDe } from "../../../domain/reglas";
import { useConsulta } from "../../../hooks/useConsulta";
import { cargarCampo } from "../../../infra/http/campoApi";
import { campanaAbierta } from "../../../logic/detalleParcela";
import type { Seccion } from "../../../models/agro";

export default function Campo() {
  const router = useRouter();
  const [seccion, setSeccion] = useState<Seccion>("predios");
  const { datos, cargando, error, recargar } = useConsulta(cargarCampo);
  const abrir = (id: number) => router.push({ pathname: "/remoto/campo/[id]", params: { id: String(id) } });

  return (
    <ScrollView contentContainerStyle={estilos.contenido} refreshControl={<RefreshControl refreshing={cargando && datos !== null} onRefresh={recargar} />}>
      <EstadoConsulta cargando={cargando && !datos} error={error} alReintentar={recargar} />
      {datos && (
        <>
          <View style={estilos.fila}>
            <MetricCard etiqueta="Predios" valor={datos.predios.length} />
            <MetricCard etiqueta="Parcelas" valor={datos.parcelas.length} />
            <MetricCard etiqueta="Sembradas" valor={datos.parcelas.filter((p) => p.estado === "EN_PRODUCCION").length} />
          </View>
          <ResumenCampo parcelas={datos.parcelas} />
          <TabSelector seccion={seccion} alCambiar={setSeccion} />
          {seccion === "predios"
            ? datos.predios.map((p) => <PredioCard key={p.id} predio={p} cantidadParcelas={parcelasDe(p.id, datos.parcelas).length} alSeleccionar={abrir} />)
            : datos.parcelas.map((p) => {
                const campana = datos.campanas.find((c) => c.parcelaId === p.id && campanaAbierta(c));
                return (
                  <ParcelaCard
                    key={p.id}
                    parcela={p}
                    nombrePredio={datos.predios.find((x) => x.id === p.predioId)?.nombre ?? "Desconocido"}
                    campana={campana}
                    cultivo={campana && datos.cultivos.find((c) => c.id === campana.cultivoId)}
                    alSeleccionar={() => abrir(p.predioId)}
                  />
                );
              })}
        </>
      )}
    </ScrollView>
  );
}

import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, FlatList, Text, View } from "react-native";
import { EmptyState } from "../../../components/EmptyState";
import { Aviso, Boton, EstadoConsulta, estilos } from "../../../components/ui";
import { useConsulta } from "../../../hooks/useConsulta";
import { useEnvio } from "../../../hooks/useEnvio";
import { descargarPredios, descartarPendiente, listarCache, sincronizar } from "../../../offline/cache";
import { useAuth } from "../../../state/AuthContext";

export default function SinConexion() {
  const router = useRouter();
  const { esAdmin } = useAuth();
  const { datos, cargando, error, recargar } = useConsulta(listarCache);
  const { enviando, error: fallo, enviar } = useEnvio();
  const [mensaje, setMensaje] = useState<string | null>(null);
  const pendientes = datos?.filter((p) => p.pendiente).length ?? 0;

  const ejecutar = (accion: () => Promise<string>) =>
    enviar(async () => {
      setMensaje(null);
      setMensaje(await accion());
      await recargar();
    });

  const descartar = (id: number, nombre: string) =>
    Alert.alert("Descartar cambio", `Se pierde lo que cambió sin conexión en ${nombre}.`, [
      { text: "Cancelar", style: "cancel" },
      {
        text: "Descartar",
        style: "destructive",
        onPress: () =>
          void ejecutar(async () => {
            await descartarPendiente(id);
            return "Cambio descartado.";
          }),
      },
    ]);

  return (
    <FlatList
      data={datos ?? []}
      keyExtractor={(p) => String(p.id)}
      contentContainerStyle={estilos.lista}
      ListHeaderComponent={
        <View style={estilos.cabeceraLista}>
          <Text style={estilos.texto}>Copia de los predios guardada en SQLite. Pendientes de confirmar: {pendientes}.</Text>
          <Boton texto="Descargar del servidor" ocupado={enviando} alPulsar={() => void ejecutar(async () => `${await descargarPredios()} predios descargados.`)} />
          <Boton
            tipo="borde"
            texto="Sincronizar cambios"
            apagado={pendientes === 0}
            ocupado={enviando}
            alPulsar={() =>
              void ejecutar(async () => {
                const r = await sincronizar();
                return [`${r.correctos} cambio(s) confirmados por el servidor.`, ...r.fallidos.map((f) => `Sigue pendiente · ${f}`)].join("\n");
              })
            }
          />
          {fallo && <Aviso tipo="error" texto={fallo} />}
          {mensaje && <Aviso texto={mensaje} />}
          <EstadoConsulta cargando={cargando && !datos} error={error} alReintentar={recargar} />
        </View>
      }
      ListEmptyComponent={datos ? <EmptyState mensaje="La copia está vacía. Con conexión, pulse Descargar." /> : undefined}
      renderItem={({ item }) => (
        <View style={[estilos.opcion, { paddingVertical: 12, gap: 8 }]}>
          <Text style={estilos.dato}>{item.nombre}</Text>
          <Text style={estilos.texto}>{item.ubicacion || "Sin ubicación"} · {item.areaHa} ha · versión {item.version}</Text>
          {item.pendiente && <Aviso texto="PENDIENTE: guardado solo en este teléfono" />}
          {esAdmin && <Boton tipo="borde" texto="Editar sin conexión" alPulsar={() => router.push({ pathname: "/remoto/offline/[id]", params: { id: String(item.id) } })} />}
          {item.pendiente && <Boton tipo="peligro" texto="Descartar cambio" alPulsar={() => descartar(item.id, item.nombre)} />}
        </View>
      )}
    />
  );
}

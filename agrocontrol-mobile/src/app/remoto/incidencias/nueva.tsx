import * as Location from "expo-location";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Text } from "react-native";
import { Aviso, Boton, Campo, EstadoConsulta, Opcion, Pantalla, estilos } from "../../../components/ui";
import { useConsulta } from "../../../hooks/useConsulta";
import { useEnvio } from "../../../hooks/useEnvio";
import { gestionApi } from "../../../infra/http/gestionApi";
import { incidenciasApi, TIPOS, type TipoIncidencia } from "../../../infra/http/incidenciasApi";
import { registrarError } from "../../../infra/log/registro";
import { nombreEstado } from "../../../domain/formato";
import { loteDe } from "../../../domain/lotes";
import { parcelasApi } from "../../../infra/http/parcelasApi";
import { prediosApi } from "../../../infra/http/prediosApi";

const consultar = async () => {
  const [parcelas, predios] = await Promise.all([parcelasApi.listar(), prediosApi.listar()]);
  return parcelas.map((p) => ({ id: p.id, texto: `${predios.find((x) => x.id === p.predioId)?.nombre ?? "?"} · ${p.codigo}` }));
};

export default function NuevaIncidencia() {
  const router = useRouter();
  // Si viene del mapa: el punto tocado y la parcela que lo contiene
  // ...o del atajo "Reportar donde estoy parado" (?aqui=1): el GPS del teléfono
  const params = useLocalSearchParams<{ lat?: string; lng?: string; parcelaId?: string; aqui?: string }>();
  const [punto, setPunto] = useState(params.lat && params.lng && Number.isFinite(Number(params.lat)) && Number.isFinite(Number(params.lng))
    ? { lat: Number(params.lat), lng: Number(params.lng), precision: null as number | null } : null);
  const [buscandoGps, setBuscandoGps] = useState(params.aqui === "1");
  const { datos: parcelas, cargando, error, recargar } = useConsulta(consultar, { vivo: false });
  const [parcelaId, setParcelaId] = useState<number | null>(params.parcelaId ? Number(params.parcelaId) : null);
  const [tipo, setTipo] = useState<TipoIncidencia>("PLAGA");
  const [descripcion, setDescripcion] = useState("");
  const envio = useEnvio();

  useEffect(() => {
    if (params.aqui !== "1") return;
    let vigente = true;
    void (async () => {
      try {
        if (!(await Location.requestForegroundPermissionsAsync()).granted) return;
        const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        if (!vigente) return;
        const p = { lat: pos.coords.latitude, lng: pos.coords.longitude, precision: pos.coords.accuracy ?? null };
        setPunto(p);
        const mapa = await gestionApi.mapa();
        const lote = loteDe([p.lat, p.lng], mapa.parcelas);
        if (vigente && lote !== null) setParcelaId((actual) => actual ?? lote);
      } catch (e) {
        registrarError("leer el GPS para reportar", e);
      } finally {
        if (vigente) setBuscandoGps(false);
      }
    })();
    return () => { vigente = false; };
  }, [params.aqui]);

  const guardar = () =>
    envio.enviar(async () => {
      if (parcelaId === null) throw new Error("Elija la parcela.");
      if (descripcion.trim().length < 5) throw new Error("Describa el problema (mínimo 5 caracteres).");
      const creada = await incidenciasApi.crear({ parcelaId, tipo, descripcion: descripcion.trim() });
      // El punto es un dato extra: si no se guarda, la incidencia ya existe y se ubica por la foto o la parcela
      if (punto) await gestionApi.ubicarIncidencia(creada.id, punto.lat, punto.lng).catch((e: unknown) => registrarError("ubicar la incidencia", e));
      router.replace({ pathname: "/remoto/incidencias/[id]", params: { id: String(creada.id) } });
    });

  return (
    <Pantalla>
      <EstadoConsulta cargando={cargando && !parcelas} error={error} alReintentar={recargar} />
      {buscandoGps && <Aviso texto="Buscando su ubicación con el GPS…" />}
      {punto && <Aviso texto={params.aqui === "1"
        ? `Ubicación de su teléfono${punto.precision ? ` (±${Math.round(punto.precision)} m)` : ""}. Revise la parcela y describa el problema.`
        : "Lugar marcado en el mapa. Después del registro puede agregar fotos."} />}
      {params.aqui === "1" && !buscandoGps && !punto && <Aviso tipo="error" texto="No se pudo leer el GPS: se guardará en el centro de la parcela que elija." />}
      <Campo etiqueta="¿Qué pasó?" value={descripcion} onChangeText={setDescripcion} multiline maxLength={1000} />
      <Text style={estilos.etiqueta}>Tipo</Text>
      {TIPOS.map((t) => <Opcion key={t} texto={nombreEstado(t)} elegida={tipo === t} alElegir={() => setTipo(t)} />)}
      <Text style={estilos.etiqueta}>Parcela</Text>
      {parcelas?.map((p) => <Opcion key={p.id} texto={p.texto} elegida={parcelaId === p.id} alElegir={() => setParcelaId(p.id)} />)}
      {envio.error && <Aviso tipo="error" texto={envio.error} />}
      <Boton texto="Registrar incidencia" ocupado={envio.enviando} alPulsar={() => void guardar()} />
    </Pantalla>
  );
}

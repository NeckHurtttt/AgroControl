import { useRouter } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { Aviso, Boton, Campo, EstadoConsulta, Opcion, Pantalla, estilos } from "../../../components/ui";
import { useConsulta } from "../../../hooks/useConsulta";
import { useEnvio } from "../../../hooks/useEnvio";
import { incidenciasApi, TIPOS, type TipoIncidencia } from "../../../infra/http/incidenciasApi";
import { parcelasApi } from "../../../infra/http/parcelasApi";
import { prediosApi } from "../../../infra/http/prediosApi";

const consultar = async () => {
  const [parcelas, predios] = await Promise.all([parcelasApi.listar(), prediosApi.listar()]);
  return parcelas.map((p) => ({ id: p.id, texto: `${predios.find((x) => x.id === p.predioId)?.nombre ?? "?"} · ${p.codigo}` }));
};

export default function NuevaIncidencia() {
  const router = useRouter();
  const { datos: parcelas, cargando, error, recargar } = useConsulta(consultar);
  const [parcelaId, setParcelaId] = useState<number | null>(null);
  const [tipo, setTipo] = useState<TipoIncidencia>("PLAGA");
  const [descripcion, setDescripcion] = useState("");
  const envio = useEnvio();

  const guardar = () =>
    envio.enviar(async () => {
      if (parcelaId === null) throw new Error("Elija la parcela.");
      if (descripcion.trim().length < 5) throw new Error("Describa el problema (mínimo 5 caracteres).");
      const creada = await incidenciasApi.crear({ parcelaId, tipo, descripcion: descripcion.trim() });
      router.replace({ pathname: "/remoto/incidencias/[id]", params: { id: String(creada.id) } });
    });

  return (
    <Pantalla>
      <EstadoConsulta cargando={cargando && !parcelas} error={error} alReintentar={recargar} />
      <Campo etiqueta="¿Qué pasó?" value={descripcion} onChangeText={setDescripcion} multiline maxLength={1000} />
      <Text style={estilos.etiqueta}>Tipo</Text>
      {TIPOS.map((t) => <Opcion key={t} texto={t} elegida={tipo === t} alElegir={() => setTipo(t)} />)}
      <Text style={estilos.etiqueta}>Parcela</Text>
      {parcelas?.map((p) => <Opcion key={p.id} texto={p.texto} elegida={parcelaId === p.id} alElegir={() => setParcelaId(p.id)} />)}
      {envio.error && <Aviso tipo="error" texto={envio.error} />}
      <Boton texto="Registrar incidencia" ocupado={envio.enviando} alPulsar={() => void guardar()} />
    </Pantalla>
  );
}

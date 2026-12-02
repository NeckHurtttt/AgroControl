import * as ImagePicker from "expo-image-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Image, Linking, Text } from "react-native";
import { Aviso, Boton, EstadoConsulta, NoDisponible, Pantalla, estilos } from "../../../components/ui";
import { useConsulta } from "../../../hooks/useConsulta";
import { useEnvio } from "../../../hooks/useEnvio";
import { cabeceraAuth, urlDe } from "../../../infra/http/apiClient";
import { incidenciasApi } from "../../../infra/http/incidenciasApi";
import { leerId } from "../../../utils/rutas";

const MAXIMO_BYTES = 5 * 1024 * 1024; // mismo límite que el backend
const FOTO = { width: "100%", height: 220, borderRadius: 10 } as const;

export default function FotosIncidencia() {
  const router = useRouter();
  const id = leerId(useLocalSearchParams<{ id: string }>().id);
  const consultar = useCallback(async () => (id === null ? [] : incidenciasApi.fotos(id)), [id]);
  const { datos: fotos, cargando, error, recargar } = useConsulta(consultar);
  const [imagen, setImagen] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [bloqueada, setBloqueada] = useState(false); // Android ya no vuelve a preguntar
  const envio = useEnvio();

  if (id === null) return <NoDisponible mensaje="Identificador no válido." alVolver={() => router.replace("/remoto/incidencias")} />;

  const elegir = (origen: "camara" | "galeria") =>
    envio.enviar(async () => {
      setMensaje(null);
      if (origen === "camara") {
        // Se pide recién al usarla. Si se niega, se avisa una vez y la galería sigue disponible.
        const permiso = await ImagePicker.requestCameraPermissionsAsync();
        setBloqueada(!permiso.granted && !permiso.canAskAgain);
        if (!permiso.granted) {
          setMensaje("Sin permiso de cámara. Puede elegir una foto de la galería.");
          return;
        }
      }
      // La galería usa el selector del sistema: entrega solo la foto elegida y no necesita permiso
      const opciones: ImagePicker.ImagePickerOptions = { mediaTypes: ["images"], quality: 0.6 };
      const resultado =
        origen === "camara" ? await ImagePicker.launchCameraAsync(opciones) : await ImagePicker.launchImageLibraryAsync(opciones);
      if (resultado.canceled) {
        setMensaje("No se eligió ninguna foto.");
        return;
      }
      const elegida = resultado.assets[0];
      if ((elegida.fileSize ?? 0) > MAXIMO_BYTES) throw new Error("La foto pesa más de 5 MB.");
      setImagen(elegida);
      setMensaje("Vista previa: todavía no se envió.");
    });

  const subir = () =>
    envio.enviar(async () => {
      if (!imagen) return;
      const foto = await incidenciasApi.subirFoto(id, imagen.uri, imagen.mimeType ?? "image/jpeg");
      setImagen(null);
      setMensaje(`El servidor guardó la foto ${foto.id} (${Math.round(foto.tamano / 1024)} KB).`);
      await recargar();
    });

  return (
    <Pantalla>
      <Boton texto="Tomar foto" apagado={envio.enviando} alPulsar={() => void elegir("camara")} />
      <Boton tipo="borde" texto="Elegir de la galería" apagado={envio.enviando} alPulsar={() => void elegir("galeria")} />
      {bloqueada && <Boton tipo="borde" texto="Abrir ajustes de permisos" alPulsar={() => void Linking.openSettings()} />}
      {imagen && <Image source={{ uri: imagen.uri }} style={FOTO} accessibilityLabel="Vista previa de la foto" />}
      {imagen && <Boton texto="Subir al servidor" ocupado={envio.enviando} alPulsar={() => void subir()} />}
      {mensaje && <Aviso texto={mensaje} />}
      {envio.error && <Aviso tipo="error" texto={envio.error} />}
      <Text style={estilos.subtitulo}>Fotos guardadas ({fotos?.length ?? 0})</Text>
      <EstadoConsulta cargando={cargando && !fotos} error={error} alReintentar={recargar} />
      {fotos?.map((f) => (
        <Image key={f.id} source={{ uri: urlDe(`/api/incidencias/${id}/fotos/${f.id}`), headers: cabeceraAuth() }} style={FOTO} accessibilityLabel={`Foto ${f.id} de la incidencia`} />
      ))}
    </Pantalla>
  );
}

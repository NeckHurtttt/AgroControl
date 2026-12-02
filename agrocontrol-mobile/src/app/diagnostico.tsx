import { useState } from "react";
import { Text } from "react-native";
import { Aviso, Boton, Campo, Dato, Pantalla, Tarjeta, estilos } from "../components/ui";
import { useEnvio } from "../hooks/useEnvio";
import { limpiarUrl } from "../infra/http/apiClient";
import { URL_POR_DEFECTO } from "../infra/http/config";
import { useAuth } from "../state/AuthContext";

type Salud = { status: string; application: string };

// Prueba GET /api/health (público, sin token) y separa los fallos: red, HTTP y formato.
export default function Diagnostico() {
  const { sesion } = useAuth();
  const [url, setUrl] = useState(sesion?.url ?? URL_POR_DEFECTO);
  const [resultado, setResultado] = useState<{ http: number; ms: number; salud: Salud } | null>(null);
  const { enviando, error, enviar } = useEnvio();

  const probar = () =>
    enviar(async () => {
      setResultado(null);
      const inicio = Date.now();
      const control = new AbortController();
      const reloj = setTimeout(() => control.abort(), 8000);
      try {
        const respuesta = await fetch(`${limpiarUrl(url)}/api/health`, { signal: control.signal }).catch(() => {
          throw new Error(control.signal.aborted ? "RED: el servidor no respondió en 8 segundos." : "RED: no hay conexión con esa dirección.");
        });
        if (!respuesta.ok) throw new Error(`HTTP: el servidor respondió ${respuesta.status}.`);
        const salud = (await respuesta.json().catch(() => {
          throw new Error("FORMATO: respondió, pero no es JSON. ¿Es el backend de AgroControl?");
        })) as Salud;
        setResultado({ http: respuesta.status, ms: Date.now() - inicio, salud });
      } finally {
        clearTimeout(reloj);
      }
    });

  return (
    <Pantalla>
      <Text style={estilos.texto}>En el emulador la PC es 10.0.2.2; localhost sería el propio Android.</Text>
      <Campo etiqueta="Servidor" value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      <Boton texto="Probar GET /api/health" ocupado={enviando} alPulsar={() => void probar()} />
      {error && <Aviso tipo="error" texto={error} />}
      {resultado && (
        <>
          <Tarjeta>
          <Dato etiqueta="HTTP" valor={String(resultado.http)} />
          <Dato etiqueta="Estado" valor={resultado.salud.status} />
          <Dato etiqueta="Aplicación" valor={resultado.salud.application} />
          <Dato etiqueta="Tiempo" valor={`${resultado.ms} ms`} />
          </Tarjeta>
        </>
      )}
    </Pantalla>
  );
}

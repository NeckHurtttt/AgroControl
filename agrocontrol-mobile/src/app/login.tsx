import { Redirect } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { Aviso, Boton, Campo, Hero, Pantalla, estilos } from "../components/ui";
import { useEnvio } from "../hooks/useEnvio";
import { URL_POR_DEFECTO } from "../infra/http/config";
import { useAuth } from "../state/AuthContext";

export default function Login() {
  const { sesion, aviso, entrar } = useAuth();
  const [url, setUrl] = useState(URL_POR_DEFECTO);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { enviando, error, enviar } = useEnvio();

  // Con sesión, el login se reemplaza: Atrás no vuelve a esta pantalla
  if (sesion) return <Redirect href="/remoto" />;

  const completo = url.trim() !== "" && email.trim() !== "" && password !== "";
  const pulsar = () => {
    if (completo) void enviar(() => entrar(url, email, password));
  };

  return (
    <Pantalla>
      <Hero sobre="AGROCONTROL" titulo="Bienvenido" texto="Entre con su usuario de AgroControl." />
      {aviso && <Aviso tipo="error" texto={aviso} />}
      <Campo etiqueta="Servidor" value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" />
      <Text style={estilos.texto}>En un teléfono real, es la IP de la PC: http://192.168.0.10:8080</Text>
      <Campo etiqueta="Correo" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false} keyboardType="email-address" />
      <Campo etiqueta="Contraseña" value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" onSubmitEditing={pulsar} />
      {error && <Aviso tipo="error" texto={error} />}
      <Boton texto="Entrar" apagado={!completo} ocupado={enviando} alPulsar={pulsar} />
    </Pantalla>
  );
}

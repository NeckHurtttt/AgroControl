import { useRouter } from "expo-router";
import { Aviso, Boton, Pantalla } from "../components/ui";

export default function NoEncontrada() {
  const router = useRouter();
  return (
    <Pantalla>
      <Aviso tipo="error" texto="Esta pantalla no existe en la app. No es un error del servidor." />
      <Boton texto="Ir al inicio" alPulsar={() => router.replace("/")} />
    </Pantalla>
  );
}

import { Link, useRouter } from "expo-router";
import { Text, View } from "react-native";
import { MetricCard } from "../components/MetricCard";
import { Boton, Hero, Pantalla, TarjetaMenu, estilos } from "../components/ui";
import { useResumenAgro } from "../hooks/useResumenAgro";
import { useAuth } from "../state/AuthContext";
import { FUENTE, PALETTE } from "../theme/palette";

export default function Inicio() {
  const router = useRouter();
  const { sesion } = useAuth();
  const resumen = useResumenAgro();
  return (
    <Pantalla>
      <Hero sobre="AGROCONTROL" titulo="Sistema real" texto={sesion ? `Sesión de ${sesion.nombreCompleto}.` : "Su campo, en orden. Requiere iniciar sesión."} />
      <Boton texto={sesion ? "Entrar al sistema" : "Iniciar sesión"} alPulsar={() => router.push("/remoto")} />

      <Text style={estilos.titulo}>Práctica local</Text>
      <Text style={estilos.texto}>Datos ficticios en memoria: se reinician al cerrar la app.</Text>
      <View style={estilos.fila}>
        <MetricCard etiqueta="Predios" valor={resumen.predios} />
        <MetricCard etiqueta="Parcelas" valor={resumen.parcelas} />
        <MetricCard etiqueta="Sembradas" valor={resumen.sembradas} />
      </View>
      <View style={estilos.rejilla}>
        <TarjetaMenu titulo="Predios" detalle="Estancias y campos" color={PALETTE.campo} alPulsar={() => router.push("/predios")} />
        <TarjetaMenu titulo="Parcelas" detalle="Lotes y hectáreas" color={PALETTE.almacen} alPulsar={() => router.push("/parcelas")} />
      </View>

      <Link href="/diagnostico" style={{ color: PALETTE.acento, fontFamily: FUENTE.texto, fontSize: 16, paddingVertical: 12, textAlign: "center", textDecorationLine: "underline" }}>
        Diagnóstico de conexión
      </Link>
    </Pantalla>
  );
}

import { useRouter } from "expo-router";
import { Alert, Text, View } from "react-native";
import { Boton, Dato, Hero, Pantalla, TarjetaMenu, estilos } from "../../components/ui";
import { contarPendientes } from "../../offline/cache";
import { useAuth } from "../../state/AuthContext";
import { PALETTE } from "../../theme/palette";

export default function MenuRemoto() {
  const router = useRouter();
  const { sesion, esAdmin, salir } = useAuth();

  const cerrar = async () => {
    const pendientes = await contarPendientes().catch(() => 0);
    if (pendientes === 0) return salir();
    Alert.alert("Hay cambios sin sincronizar", `Si cierra sesión se pierden ${pendientes} cambio(s).`, [
      { text: "Cancelar", style: "cancel" },
      { text: "Cerrar igual", style: "destructive", onPress: () => void salir() },
    ]);
  };

  return (
    <Pantalla>
      <Hero sobre={sesion?.rol.replaceAll("_", " ") ?? ""} titulo={sesion?.nombreCompleto ?? ""} texto="Datos de Spring Boot y PostgreSQL." />
      <Dato etiqueta="Servidor" valor={sesion?.url ?? ""} />
      {!esAdmin && <Text style={estilos.texto}>Su rol consulta predios y parcelas; solo el administrador los modifica.</Text>}
      <View style={estilos.rejilla}>
        <TarjetaMenu titulo="Estado del campo" detalle="Resumen por predio" color={PALETTE.campo} alPulsar={() => router.push("/remoto/campo")} />
        <TarjetaMenu titulo="Predios" detalle="Estancias y campos" color={PALETTE.campo} alPulsar={() => router.push("/remoto/predios")} />
        <TarjetaMenu titulo="Parcelas" detalle="Lotes y hectáreas" color={PALETTE.campo} alPulsar={() => router.push("/remoto/parcelas")} />
        <TarjetaMenu titulo="Incidencias y fotos" detalle="Plagas y problemas" color={PALETTE.almacen} alPulsar={() => router.push("/remoto/incidencias")} />
        <TarjetaMenu titulo="Sin conexión" detalle="Editar sin señal y sincronizar" color={PALETTE.gestion} alPulsar={() => router.push("/remoto/offline")} />
      </View>
      <Boton tipo="peligro" texto="Cerrar sesión" alPulsar={() => void cerrar()} />
    </Pantalla>
  );
}

import { Users } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import { useEnvio } from "../hooks/useEnvio";
import { FUENTE, PALETTE } from "../theme/palette";
import { Aviso, Boton } from "./ui";

type Props = {
  que: string; // "este predio"
  quien: string | null; // nombre de quien guardó antes, si se sabe por las novedades en vivo
  alVerSuyos: () => void;
  alGuardarMio: () => Promise<void>;
};

// El servidor rechazó el guardado con 409 (control de versión): nadie pierde cambios sin decidirlo.
export function ConflictoEdicion({ que, quien, alVerSuyos, alGuardarMio }: Props) {
  const { enviando, error, enviar } = useEnvio();
  const otro = quien ?? "Otro usuario";
  return (
    <View style={styles.caja} accessibilityLiveRegion="assertive">
      <View style={styles.titulo}>
        <Users size={20} color={PALETTE.inactivo} />
        <Text style={styles.textoTitulo}>{otro} guardó {que} mientras usted lo editaba</Text>
      </View>
      <Text style={styles.texto}>
        Sus cambios no se guardaron, para no pisar los de {quien ?? "la otra persona"}. Elija qué hacer:
      </Text>
      <Boton tipo="borde" texto={`Ver la versión de ${quien ?? "la otra persona"}`} apagado={enviando} alPulsar={alVerSuyos} />
      <Boton tipo="peligro" texto="Guardar la mía encima" ocupado={enviando} alPulsar={() => void enviar(alGuardarMio)} />
      {error && <Aviso tipo="error" texto={error} />}
    </View>
  );
}

const styles = StyleSheet.create({
  caja: { gap: 10, padding: 14, borderRadius: 14, borderWidth: 2, borderColor: PALETTE.inactivo, backgroundColor: PALETTE.inactivoSuave },
  titulo: { flexDirection: "row", alignItems: "center", gap: 8 },
  textoTitulo: { flex: 1, fontFamily: FUENTE.titulo, fontSize: 16, color: PALETTE.inactivo },
  texto: { fontFamily: FUENTE.texto, fontSize: 14, color: PALETTE.texto, lineHeight: 20 },
});

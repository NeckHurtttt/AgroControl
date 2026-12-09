import { Sparkles } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import { haceCuanto, NOVEDAD_MS, useAhora, usePulso } from "../hooks/pulsoVivo";
import { FUENTE, PALETTE } from "../theme/palette";

const VERDE_VIVO = "#4ADE80";

// Cabecera: "● En vivo · hace 3 s". Demuestra que la pantalla sigue pidiendo datos al servidor.
export function IndicadorEnVivo() {
  const { ultima } = usePulso();
  const ahora = useAhora();
  if (ultima === null) return null;
  const atrasado = ahora - ultima > 15000; // más de 3 refrescos sin respuesta
  return (
    <View
      style={styles.pastilla}
      accessibilityLabel={`Datos actualizados ${haceCuanto(ultima, ahora)}`}
    >
      <View style={[styles.punto, { backgroundColor: atrasado ? PALETTE.textoSuave : VERDE_VIVO }]} />
      <Text style={styles.textoPastilla} maxFontSizeMultiplier={1.2}>
        {atrasado ? "Sin respuesta" : "En vivo"} · {haceCuanto(ultima, ahora)}
      </Text>
    </View>
  );
}

// Franja que aparece unos segundos cuando un refresco automático trae algo nuevo (lo subió otro celular).
export function NovedadEnVivo() {
  const { novedad, mensaje } = usePulso();
  const ahora = useAhora(500);
  if (novedad === null || ahora - novedad >= NOVEDAD_MS) return null;
  return (
    <View style={styles.franja} accessibilityLiveRegion="polite">
      <Sparkles size={18} color={PALETTE.acento} />
      <Text style={styles.textoFranja} maxFontSizeMultiplier={1.4}>
        {mensaje ?? "Llegaron datos nuevos de otro usuario."} La lista ya está actualizada.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pastilla: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, backgroundColor: "rgba(255,255,255,0.12)" },
  punto: { width: 8, height: 8, borderRadius: 4 },
  textoPastilla: { color: PALETTE.superficie, fontFamily: FUENTE.texto, fontSize: 12 },
  franja: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 10, backgroundColor: PALETTE.acentoSuave },
  textoFranja: { flex: 1, color: PALETTE.texto, fontFamily: FUENTE.texto, fontSize: 14, lineHeight: 19 },
});

import { StyleSheet, Text, View } from "react-native";
import { FUENTE, PALETTE } from "../theme/palette";

type Props = {
  etiqueta: string;
  valor: number;
};

export function MetricCard({ etiqueta, valor }: Props) {
  return (
    <View style={styles.tarjeta} accessible accessibilityLabel={`${etiqueta}: ${valor}`}>
      <Text style={styles.valor}>{valor}</Text>
      <Text style={styles.etiqueta} numberOfLines={1} adjustsFontSizeToFit>{etiqueta}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    flex: 1,
    minWidth: 90,
    backgroundColor: PALETTE.superficie,
    borderRadius: 22,
    paddingVertical: 16,
    paddingHorizontal: 8,
    elevation: 3,
    shadowColor: PALETTE.oscuro,
    alignItems: "center",
  },
  valor: { fontSize: 30, fontFamily: FUENTE.titulo, color: PALETTE.acento },
  etiqueta: { fontFamily: FUENTE.texto, fontSize: 14, color: PALETTE.textoSuave },
});

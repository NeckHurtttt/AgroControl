import { Sprout } from "lucide-react-native";
import { StyleSheet, Text, View } from "react-native";
import { FUENTE, PALETTE } from "../theme/palette";

type Props = {
  mensaje: string;
};

// "Sin resultados" es un estado válido, no un error.
export function EmptyState({ mensaje }: Props) {
  return (
    <View style={styles.caja}>
      <Sprout size={34} color={PALETTE.ejemplo} />
      <Text style={styles.texto}>{mensaje}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  caja: {
    borderRadius: 22,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: PALETTE.borde,
    padding: 28,
    gap: 10,
    alignItems: "center",
  },
  texto: { fontFamily: FUENTE.texto, fontSize: 15, color: PALETTE.textoSuave, textAlign: "center" },
});

import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Seccion } from "../models/agro";
import { FUENTE, PALETTE } from "../theme/palette";

type Props = {
  seccion: Seccion;
  alCambiar: (seccion: Seccion) => void;
};

const OPCIONES: { valor: Seccion; texto: string }[] = [
  { valor: "predios", texto: "Predios" },
  { valor: "parcelas", texto: "Parcelas" },
];

export function TabSelector({ seccion, alCambiar }: Props) {
  return (
    <View style={styles.fila}>
      {OPCIONES.map((opcion) => {
        const activo = seccion === opcion.valor;
        return (
          <Pressable
            key={opcion.valor}
            accessibilityRole="button"
            accessibilityState={{ selected: activo }}
            onPress={() => alCambiar(opcion.valor)}
            style={[styles.boton, activo && styles.botonActivo]}
          >
            <Text style={[styles.texto, activo && styles.textoActivo]}>{opcion.texto}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  fila: { flexDirection: "row", gap: 4, padding: 4, borderRadius: 999, backgroundColor: PALETTE.pista },
  boton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 999,
    alignItems: "center",
  },
  botonActivo: { backgroundColor: PALETTE.acento },
  texto: { fontSize: 16, fontFamily: FUENTE.fuerte, color: PALETTE.acento },
  textoActivo: { color: PALETTE.superficie },
});

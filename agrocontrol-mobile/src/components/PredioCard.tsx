import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Predio } from "../models/agro";
import { FUENTE, PALETTE } from "../theme/palette";

type Props = {
  predio: Predio;
  cantidadParcelas: number;
  nota?: string;
  alSeleccionar: (id: number) => void;
};

// El hijo avisa con alSeleccionar; la pantalla decide a dónde navegar.
export function PredioCard({ predio, cantidadParcelas, nota, alSeleccionar }: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Ver parcelas de ${predio.nombre}`}
      onPress={() => alSeleccionar(predio.id)}
      style={styles.tarjeta}
    >
      <View style={styles.cabecera}>
        <Text style={styles.nombre}>{predio.nombre}</Text>
        <Text style={[styles.estado, !predio.activo && styles.estadoInactivo]}>
          {predio.activo ? "ACTIVO" : "INACTIVO"}
        </Text>
      </View>
      <Text style={styles.detalle}>
        {predio.ubicacion || "Sin ubicación"} · {predio.areaHa} ha · {cantidadParcelas} parcela(s)
      </Text>
      {nota && <Text style={styles.marca}>{nota}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tarjeta: {
    backgroundColor: PALETTE.superficie,
    borderRadius: 18,
    borderWidth: 2,
    borderColor: PALETTE.borde,
    padding: 14,
    gap: 4,
  },
  cabecera: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  nombre: { fontSize: 16, fontFamily: FUENTE.titulo, color: PALETTE.texto, flexShrink: 1 },
  estado: {
    fontSize: 12,
    fontFamily: FUENTE.fuerte,
    color: PALETTE.acento,
    backgroundColor: PALETTE.acentoSuave,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  estadoInactivo: { color: PALETTE.inactivo, backgroundColor: PALETTE.inactivoSuave },
  detalle: { fontFamily: FUENTE.texto, fontSize: 14, color: PALETTE.textoSuave },
  marca: { fontSize: 13, fontFamily: FUENTE.fuerte, color: PALETTE.acento },
});

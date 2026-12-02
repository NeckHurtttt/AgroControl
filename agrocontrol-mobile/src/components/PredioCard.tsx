import { MapPinned } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Predio } from "../models/agro";
import { FUENTE, PALETTE } from "../theme/palette";
import { Insignia, estilos } from "./ui";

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
      style={({ pressed }) => [estilos.tarjeta, pressed && estilos.hundido]}
    >
      <View style={estilos.renglon}>
        <Insignia icono={MapPinned} color={predio.activo ? PALETTE.acento : PALETTE.textoSuave} />
        <View style={estilos.flex}>
          <View style={styles.cabecera}>
            <Text style={styles.nombre}>{predio.nombre}</Text>
            <Text style={[styles.estado, !predio.activo && styles.estadoInactivo]}>{predio.activo ? "ACTIVO" : "INACTIVO"}</Text>
          </View>
          <Text style={styles.detalle}>
            {predio.ubicacion || "Sin ubicación"} · {predio.areaHa} ha · {cantidadParcelas} parcela(s)
          </Text>
        </View>
      </View>
      {nota && <Text style={styles.marca}>{nota}</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  cabecera: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  nombre: { fontSize: 17, fontFamily: FUENTE.titulo, color: PALETTE.texto, flexShrink: 1 },
  estado: {
    fontSize: 12,
    fontFamily: FUENTE.fuerte,
    color: PALETTE.acento,
    backgroundColor: PALETTE.acentoSuave,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  estadoInactivo: { color: PALETTE.inactivo, backgroundColor: PALETTE.inactivoSuave },
  detalle: { fontFamily: FUENTE.texto, fontSize: 14, color: PALETTE.textoSuave },
  marca: { fontSize: 13, fontFamily: FUENTE.fuerte, color: PALETTE.acento },
});

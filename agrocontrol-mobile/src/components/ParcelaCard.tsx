import { Pressable, StyleSheet, Text, View } from "react-native";
import { useResaltado } from "../hooks/novedades";
import type { Campana, Cultivo, Parcela } from "../models/agro";
import { FUENTE, PALETTE } from "../theme/palette";
import { visualParcela } from "../theme/estados";
import { CampanaProgreso } from "./CampanaProgreso";
import { EstadoChip } from "./EstadoChip";
import { estilos } from "./ui";

type Props = {
  parcela: Parcela;
  nombrePredio: string;
  campana?: Campana; // campaña en curso o planificada, si la hay
  cultivo?: Cultivo;
  alSeleccionar?: (id: number) => void;
};

export function ParcelaCard({ parcela, nombrePredio, campana, cultivo, alSeleccionar }: Props) {
  const visual = visualParcela(parcela.estado);
  const nuevo = useResaltado("PARCELA", parcela.id);
  return (
    <Pressable
      accessibilityRole={alSeleccionar ? "button" : undefined}
      accessibilityLabel={`Parcela ${parcela.codigo}, ${parcela.areaHa} hectáreas, predio ${nombrePredio}, ${visual.texto}`}
      disabled={!alSeleccionar}
      onPress={() => alSeleccionar?.(parcela.id)}
      style={({ pressed }) => [estilos.tarjeta, styles.borde, { borderLeftColor: visual.color }, nuevo && estilos.resaltada, nuevo && { borderLeftColor: visual.color, borderLeftWidth: 6 }, pressed && estilos.hundido]}
    >
      <View style={styles.cabecera}>
        <Text style={styles.codigo}>
          {parcela.codigo} <Text style={styles.id}>#{parcela.id}</Text>
        </Text>
        <EstadoChip estado={parcela.estado} />
      </View>
      <Text style={styles.detalle}>
        {parcela.areaHa} ha · Predio: <Text style={styles.predio}>{nombrePredio}</Text>
      </Text>
      {campana && cultivo && <CampanaProgreso campana={campana} cultivo={cultivo} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  borde: { borderLeftWidth: 6, gap: 4 },
  cabecera: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  codigo: { fontSize: 16, fontFamily: FUENTE.titulo, color: PALETTE.texto },
  id: { fontSize: 13, fontFamily: FUENTE.texto, color: PALETTE.textoSuave },
  detalle: { fontFamily: FUENTE.texto, fontSize: 14, color: PALETTE.textoSuave },
  predio: { color: PALETTE.acento, fontFamily: FUENTE.fuerte },
});

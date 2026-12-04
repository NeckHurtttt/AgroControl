import { usePathname, useRouter, type Href } from "expo-router";
import { ClipboardList, House, LandPlot, Map, TriangleAlert, type LucideIcon } from "lucide-react-native";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { puedeVer } from "../domain/gestion";
import { useAuth } from "../state/AuthContext";
import { FUENTE, PALETTE } from "../theme/palette";

const PESTANAS: { ruta: string; texto: string; icono: LucideIcon }[] = [
  { ruta: "/remoto", texto: "Inicio", icono: House },
  { ruta: "/remoto/predios", texto: "Predios", icono: LandPlot },
  { ruta: "/remoto/mapa", texto: "Mapa", icono: Map },
  { ruta: "/remoto/labores", texto: "Labores", icono: ClipboardList },
  { ruta: "/remoto/incidencias", texto: "Alertas", icono: TriangleAlert },
];

// Solo en las pantallas principales: en formularios y fichas se vuelve con Atrás.
export function BarraInferior() {
  const ruta = usePathname();
  const router = useRouter();
  const margen = useSafeAreaInsets();
  const { sesion } = useAuth();
  if (!PESTANAS.some((p) => p.ruta === ruta)) return null;
  const ir = (destino: string) => {
    if (destino === ruta) return;
    if (destino === "/remoto") router.dismissTo("/remoto");
    else if (ruta === "/remoto") router.push(destino as Href);
    else router.replace(destino as Href); // entre pestañas no se apila: Atrás siempre lleva a Inicio
  };
  return (
    <View style={[styles.barra, { paddingBottom: margen.bottom + 6 }]}>
      {PESTANAS.filter((p) => p.ruta !== "/remoto/incidencias" || puedeVer(sesion?.rol, "incidencias")).map(({ ruta: destino, texto, icono: Icono }) => {
        const activa = destino === ruta;
        return (
          <Pressable key={destino} accessibilityRole="tab" accessibilityLabel={`Ir a ${texto}`} accessibilityState={{ selected: activa }} onPress={() => ir(destino)} style={styles.pestana}>
            <View style={[styles.pildora, activa && { backgroundColor: PALETTE.acentoSuave }]}>
              <Icono size={22} color={activa ? PALETTE.acento : PALETTE.textoSuave} />
            </View>
            {/* Texto grande del sistema: crece hasta 1,3x y no se parte en dos líneas; el lector de pantalla lee accessibilityLabel */}
            <Text style={[styles.texto, activa && { color: PALETTE.acento }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>{texto}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  barra: { flexDirection: "row", backgroundColor: PALETTE.superficie, borderTopWidth: 1, borderTopColor: PALETTE.borde, paddingTop: 6 },
  pestana: { flex: 1, minHeight: 50, alignItems: "center", justifyContent: "center", gap: 2 },
  pildora: { borderRadius: 999, paddingHorizontal: 16, paddingVertical: 4 },
  texto: { fontFamily: FUENTE.fuerte, fontSize: 12, color: PALETTE.textoSuave },
});

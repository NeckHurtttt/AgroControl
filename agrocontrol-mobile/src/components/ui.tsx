import type { ReactNode } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type TextInputProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FUENTE, PALETTE } from "../theme/palette";

// Pantalla con scroll que se achica cuando aparece el teclado: así no tapa el botón Guardar.
export function Pantalla({ children }: { children: ReactNode }) {
  const margen = useSafeAreaInsets();
  return (
    <KeyboardAvoidingView style={estilos.flex} behavior="padding" keyboardVerticalOffset={margen.top + 56}>
      <ScrollView contentContainerStyle={[estilos.contenido, { paddingBottom: margen.bottom + 24 }]} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

type BotonProps = { texto: string; alPulsar: () => void; tipo?: "lleno" | "borde" | "peligro"; apagado?: boolean; ocupado?: boolean };

export function Boton({ texto, alPulsar, tipo = "lleno", apagado = false, ocupado = false }: BotonProps) {
  const bloqueado = apagado || ocupado;
  const color = tipo === "lleno" ? PALETTE.superficie : tipo === "peligro" ? PALETTE.inactivo : PALETTE.acento;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      accessibilityState={{ disabled: bloqueado, busy: ocupado }}
      disabled={bloqueado}
      onPress={alPulsar}
      style={({ pressed }) => [
        estilos.boton,
        tipo === "lleno" ? estilos.botonLleno : { borderColor: color },
        bloqueado && estilos.apagado,
        pressed && estilos.pulsado,
      ]}
    >
      {ocupado ? <ActivityIndicator color={color} /> : <Text style={[estilos.botonTexto, { color }]}>{texto}</Text>}
    </Pressable>
  );
}

// Encabezado con lomas y sol, como el inicio de la web. Es decorativo: el lector de pantalla lee solo el texto.
export function Hero({ sobre, titulo, texto }: { sobre: string; titulo: string; texto: string }) {
  return (
    <View style={estilos.hero}>
      <View style={estilos.sol} />
      <View style={[estilos.loma, { right: -60, bottom: -150 }]} />
      <View style={[estilos.loma, { right: 110, bottom: -190 }]} />
      <Text style={estilos.heroSobre}>{sobre}</Text>
      <Text style={estilos.heroTitulo} accessibilityRole="header">{titulo}</Text>
      <Text style={estilos.heroTexto}>{texto}</Text>
    </View>
  );
}

// Tarjeta de menú con el color de su grupo.
export function TarjetaMenu({ titulo, detalle, color, alPulsar }: { titulo: string; detalle: string; color: string; alPulsar: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={titulo} onPress={alPulsar} style={({ pressed }) => [estilos.tarjetaMenu, { borderTopColor: color }, pressed && estilos.pulsado]}>
      <Text style={[estilos.tarjetaTitulo, { color }]}>{titulo}</Text>
      <Text style={estilos.tarjetaDetalle}>{detalle}</Text>
    </Pressable>
  );
}

export function Campo({ etiqueta, error, ...resto }: TextInputProps & { etiqueta: string; error?: string }) {
  return (
    <View style={estilos.grupo}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      <TextInput
        accessibilityLabel={error ? `${etiqueta}. Error: ${error}` : etiqueta}
        placeholderTextColor={PALETTE.ejemplo}
        style={[estilos.campo, error ? estilos.campoError : null]}
        {...resto}
      />
      {error ? <Text style={estilos.errorCampo} accessibilityLiveRegion="polite">{error}</Text> : null}
    </View>
  );
}

export function Opcion({ texto, elegida, alElegir }: { texto: string; elegida: boolean; alElegir: () => void }) {
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: elegida }} onPress={alElegir} style={[estilos.opcion, elegida && estilos.opcionElegida]}>
      <Text style={estilos.opcionTexto}>{elegida ? "◉" : "○"} {texto}</Text>
    </Pressable>
  );
}

export function Aviso({ texto, tipo = "info" }: { texto: string; tipo?: "info" | "error" }) {
  return (
    <Text accessibilityLiveRegion="polite" style={[estilos.aviso, tipo === "error" && estilos.avisoError]}>
      {texto}
    </Text>
  );
}

// Cargando o error de una consulta, con reintento.
export function EstadoConsulta({ cargando, error, alReintentar }: { cargando: boolean; error: string | null; alReintentar: () => void }) {
  if (error) {
    return (
      <View style={estilos.bloque}>
        <Aviso tipo="error" texto={error} />
        <Boton tipo="borde" texto="Reintentar" ocupado={cargando} alPulsar={alReintentar} />
      </View>
    );
  }
  return cargando ? <ActivityIndicator size="large" color={PALETTE.acento} accessibilityLabel="Cargando" /> : null;
}

// Ruta válida pero sin registro: mensaje claro y una salida.
export function NoDisponible({ mensaje, alVolver }: { mensaje: string; alVolver: () => void }) {
  return (
    <Pantalla>
      <Aviso tipo="error" texto={mensaje} />
      <Boton tipo="borde" texto="Volver a la lista" alPulsar={alVolver} />
    </Pantalla>
  );
}

export function Dato({ etiqueta, valor }: { etiqueta: string; valor: string }) {
  return (
    <Text style={estilos.dato}>
      <Text style={estilos.datoEtiqueta}>{etiqueta}: </Text>
      {valor}
    </Text>
  );
}

export const estilos = StyleSheet.create({
  flex: { flex: 1 },
  contenido: { padding: 18, gap: 14 },
  lista: { padding: 18, gap: 10 },
  cabeceraLista: { gap: 10, marginBottom: 4 },
  bloque: { gap: 10 },
  formulario: { gap: 14 },
  fila: { flexDirection: "row", gap: 12 },
  titulo: { fontSize: 24, fontFamily: FUENTE.titulo, color: PALETTE.texto },
  subtitulo: { fontSize: 18, fontFamily: FUENTE.titulo, color: PALETTE.texto, marginTop: 6 },
  texto: { fontFamily: FUENTE.texto, fontSize: 15, color: PALETTE.textoSuave, lineHeight: 21 },
  dato: { fontFamily: FUENTE.texto, fontSize: 16, color: PALETTE.texto },
  datoEtiqueta: { fontFamily: FUENTE.fuerte },
  boton: { minHeight: 52, borderRadius: 999, borderWidth: 2, borderColor: PALETTE.acento, paddingHorizontal: 14, paddingVertical: 10, alignItems: "center", justifyContent: "center" },
  botonLleno: { backgroundColor: PALETTE.acento },
  botonTexto: { fontSize: 16, fontFamily: FUENTE.fuerte, textAlign: "center" },
  apagado: { opacity: 0.5 },
  pulsado: { opacity: 0.7 },
  grupo: { gap: 5 },
  etiqueta: { fontSize: 15, fontFamily: FUENTE.fuerte, color: PALETTE.texto },
  campo: { minHeight: 48, borderWidth: 1, borderColor: PALETTE.borde, borderRadius: 12, paddingHorizontal: 12, fontFamily: FUENTE.texto, fontSize: 16, color: PALETTE.texto, backgroundColor: PALETTE.superficie },
  campoError: { borderColor: PALETTE.inactivo, borderWidth: 2 },
  errorCampo: { color: PALETTE.inactivo, fontFamily: FUENTE.texto, fontSize: 14 },
  opcion: { minHeight: 48, justifyContent: "center", borderWidth: 1, borderColor: PALETTE.borde, borderRadius: 12, paddingHorizontal: 12, backgroundColor: PALETTE.superficie },
  opcionElegida: { borderColor: PALETTE.acento, backgroundColor: PALETTE.acentoSuave },
  opcionTexto: { fontFamily: FUENTE.texto, fontSize: 16, color: PALETTE.texto },
  aviso: { fontFamily: FUENTE.texto, fontSize: 15, lineHeight: 21, color: PALETTE.texto, backgroundColor: PALETTE.acentoSuave, padding: 12, borderRadius: 12 },
  hero: { overflow: "hidden", borderRadius: 24, backgroundColor: PALETTE.acento, padding: 20, minHeight: 150, justifyContent: "center", gap: 4 },
  sol: { position: "absolute", right: 28, top: 20, width: 44, height: 44, borderRadius: 22, backgroundColor: PALETTE.trigo },
  loma: { position: "absolute", width: 300, height: 220, borderRadius: 150, backgroundColor: "rgba(255,255,255,0.12)" },
  heroSobre: { fontFamily: FUENTE.fuerte, fontSize: 12, letterSpacing: 1, color: "#DBE8D6" },
  heroTitulo: { fontFamily: FUENTE.titulo, fontSize: 26, color: "#FFFFFF", paddingRight: 60 },
  heroTexto: { fontFamily: FUENTE.texto, fontSize: 15, lineHeight: 21, color: "#F4F8EF" },
  rejilla: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  tarjetaMenu: { flexGrow: 1, flexBasis: "45%", minHeight: 96, borderRadius: 18, borderWidth: 1, borderTopWidth: 5, borderColor: PALETTE.borde, backgroundColor: PALETTE.superficie, padding: 14, gap: 4 },
  tarjetaTitulo: { fontFamily: FUENTE.titulo, fontSize: 17 },
  tarjetaDetalle: { fontFamily: FUENTE.texto, fontSize: 14, color: PALETTE.textoSuave },
  avisoError: { color: PALETTE.inactivo, backgroundColor: PALETTE.inactivoSuave },
});

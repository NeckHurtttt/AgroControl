// Misma identidad que la web (frontend/src/styles/identidad.css): verde soya, trigo y fondo crema.
// Colores centralizados: cambiar un token actualiza todos los componentes.
export const PALETTE = {
  fondo: "#F6F3EA",
  superficie: "#FFFDF8",
  acento: "#2F6F3E",
  acentoSuave: "#E6F2E4",
  texto: "#24302A",
  textoSuave: "#5F685C",
  borde: "#E7E1D2",
  ejemplo: "#8A978D", // texto de ejemplo en campos vacíos
  inactivo: "#B3261E",
  inactivoSuave: "#FBE9E7",
  // Estados de parcela
  sembrada: "#2F6F3E",
  sembradaSuave: "#E6F2E4",
  disponible: "#B26A00",
  disponibleSuave: "#FFF1D6",
  descanso: "#6D5A4B",
  descansoSuave: "#EFE8E2",
  pista: "#EFE9DC", // fondo de las barras de progreso
  // Marca y grupos del menú
  oscuro: "#173B2A",
  trigo: "#E0A526",
  campo: "#2F6F3E",
  almacen: "#B7791F",
  gestion: "#6B46C1",
} as const;

// Outfit para títulos y Nunito Sans para texto; expo-font las incrusta en la APK (app.json).
export const FUENTE = {
  titulo: "Outfit_700Bold",
  texto: "NunitoSans_400Regular",
  fuerte: "NunitoSans_700Bold",
} as const;

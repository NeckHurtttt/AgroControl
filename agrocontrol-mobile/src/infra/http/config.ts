import { Platform } from "react-native";

// En el emulador, localhost es el propio Android: la PC se ve como 10.0.2.2.
// En un teléfono real se escribe la IP de la PC en la pantalla de login (o EXPO_PUBLIC_API_URL al compilar).
export const URL_POR_DEFECTO =
  process.env.EXPO_PUBLIC_API_URL ?? (Platform.OS === "android" ? "http://10.0.2.2:8080" : "http://localhost:8080");

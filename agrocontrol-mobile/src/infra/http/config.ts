// En el emulador, localhost es el propio Android: la PC se ve como 10.0.2.2.
// En un teléfono real se escribe la IP de la PC en la pantalla de login (o EXPO_PUBLIC_API_URL al compilar).
// Por defecto, el servidor en la nube (Render): los celulares se conectan directo, sin la PC.
export const URL_NUBE = "https://agrocontrol-3thx.onrender.com";
export const URL_POR_DEFECTO = process.env.EXPO_PUBLIC_API_URL ?? URL_NUBE;

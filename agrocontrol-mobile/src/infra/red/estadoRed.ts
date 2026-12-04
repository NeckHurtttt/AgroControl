// Último estado de red que informó Android (lo actualiza useConexion con NetInfo).
// Vive aparte y sin dependencias nativas para que el cliente HTTP y las pruebas lo usen sin cargar NetInfo.
//   true  = hay una red (Wi-Fi o datos) activa
//   false = Android dice que NO hay ninguna red
//   null  = todavía no se sabe (al abrir la app)
// Ojo: "hay red" no garantiza que el backend responda; eso solo lo prueba una petición real.
let conectado: boolean | null = null;
const oyentes = new Set<(valor: boolean | null) => void>();

export function fijarEstadoRed(valor: boolean | null): void {
  if (valor === conectado) return;
  conectado = valor;
  for (const oyente of oyentes) oyente(valor);
}

export const estadoRed = (): boolean | null => conectado;

export function escucharRed(oyente: (valor: boolean | null) => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

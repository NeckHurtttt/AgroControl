import { useEffect, useState, useSyncExternalStore } from "react";

// Estado compartido del refresco automático: cuándo respondió el servidor por última vez y cuándo trajo
// algo distinto de lo que ya se veía (lo subió otro celular o la web). Lo alimenta useConsulta y lo
// muestran el indicador "En vivo" de la cabecera y la franja de novedades.
// mensaje: quién hizo el cambio, cuando lo dice el servidor (novedades en vivo); null = aviso genérico.
type Pulso = { ultima: number | null; novedad: number | null; mensaje: string | null };

export const NOVEDAD_MS = 4000;
const VACIO: Pulso = { ultima: null, novedad: null, mensaje: null };
let pulso: Pulso = VACIO;
const oyentes = new Set<() => void>();
const avisar = () => oyentes.forEach((o) => o());

// Lo llama useConsulta. Un cambio detectado por comparación no tapa un aviso con nombre que sigue a la vista.
export function marcarPulso(huboCambio: boolean, ahora = Date.now()) {
  const conNombreVigente = pulso.mensaje !== null && pulso.novedad !== null && ahora - pulso.novedad < NOVEDAD_MS;
  pulso = huboCambio && !conNombreVigente ? { ultima: ahora, novedad: ahora, mensaje: null } : { ...pulso, ultima: ahora };
  avisar();
}

// Lo llama el canal de novedades: "Tito agregó un predio".
export function marcarNovedadCon(mensaje: string, ahora = Date.now()) {
  pulso = { ultima: ahora, novedad: ahora, mensaje };
  avisar();
}

export function leerPulso(): Pulso {
  return pulso;
}

export function reiniciarPulso() {
  pulso = VACIO;
  avisar();
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

// Señal "algo cambió en el servidor": las pantallas en vivo vuelven a consultar al instante, sin esperar los 5 s.
const alRefrescar = new Set<() => void>();
export function pedirRefresco() {
  alRefrescar.forEach((f) => f());
}
export function escucharRefresco(f: () => void) {
  alRefrescar.add(f);
  return () => {
    alRefrescar.delete(f);
  };
}

export function usePulso(): Pulso {
  return useSyncExternalStore(suscribir, leerPulso, leerPulso);
}

// "hace 3 s", "hace 2 min"; se vuelve a pintar cada segundo.
export function haceCuanto(desde: number, ahora: number): string {
  const s = Math.max(0, Math.round((ahora - desde) / 1000));
  if (s < 60) return `hace ${s} s`;
  return `hace ${Math.floor(s / 60)} min`;
}

export function useAhora(cadaMs = 1000): number {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const reloj = setInterval(() => setAhora(Date.now()), cadaMs);
    return () => clearInterval(reloj);
  }, [cadaMs]);
  return ahora;
}

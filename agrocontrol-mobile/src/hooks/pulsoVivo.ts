import { useEffect, useState, useSyncExternalStore } from "react";

// Estado compartido del refresco automático: cuándo respondió el servidor por última vez y cuándo trajo
// algo distinto de lo que ya se veía (lo subió otro celular o la web). Lo alimenta useConsulta y lo
// muestran el indicador "En vivo" de la cabecera y la franja de novedades.
type Pulso = { ultima: number | null; novedad: number | null };

let pulso: Pulso = { ultima: null, novedad: null };
const oyentes = new Set<() => void>();

export function marcarPulso(huboCambio: boolean, ahora = Date.now()) {
  pulso = { ultima: ahora, novedad: huboCambio ? ahora : pulso.novedad };
  oyentes.forEach((o) => o());
}

export function leerPulso(): Pulso {
  return pulso;
}

export function reiniciarPulso() {
  pulso = { ultima: null, novedad: null };
  oyentes.forEach((o) => o());
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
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

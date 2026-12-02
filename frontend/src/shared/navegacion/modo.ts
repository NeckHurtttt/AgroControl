import { useSyncExternalStore } from 'react';

// Cómo prefiere moverse cada persona por la app; queda en este dispositivo.
export type ModoNav = 'lateral' | 'rueda' | 'tarjetas';
export const MODOS: Record<ModoNav, { nombre: string; descripcion: string }> = {
  lateral: { nombre: 'Barra lateral', descripcion: 'Todo a la izquierda, agrupado por colores' },
  rueda: { nombre: 'Rueda', descripcion: 'Un botón redondo abre las secciones en círculo' },
  tarjetas: { nombre: 'Tarjetas', descripcion: 'Secciones como tarjetas que se deslizan arriba' },
};

const CLAVE = 'agrocontrol.navegacion';
const oyentes = new Set<() => void>();
let actual: ModoNav = (() => {
  try {
    const v = localStorage.getItem(CLAVE);
    return v === 'rueda' || v === 'tarjetas' ? v : 'lateral';
  } catch {
    return 'lateral';
  }
})();

export function elegirModo(modo: ModoNav) {
  actual = modo;
  try { localStorage.setItem(CLAVE, modo); } catch { /* solo esta sesión */ }
  oyentes.forEach((o) => o());
}

export function useModoNav(): ModoNav {
  return useSyncExternalStore((o) => { oyentes.add(o); return () => { oyentes.delete(o); }; }, () => actual);
}

import type { Punto } from "./formato";

type LoteUbicado = { id: number; latitud: number | null; longitud: number | null; contorno: readonly Punto[] | null };

const adentro = (p: Punto, c: readonly Punto[]) => {
  let d = false;
  for (let i = 0, j = c.length - 1; i < c.length; j = i++) {
    if ((c[i][0] > p[0]) !== (c[j][0] > p[0]) && p[1] < ((c[j][1] - c[i][1]) * (p[0] - c[i][0])) / (c[j][0] - c[i][0]) + c[i][1]) d = !d;
  }
  return d;
};

/** Lote que contiene el punto o, si ninguno, el de centro más cercano (null si no hay lotes ubicados). */
export function loteDe(p: Punto, lotes: readonly LoteUbicado[]): number | null {
  const conBorde = lotes.find((x) => x.contorno && x.contorno.length >= 3 && adentro(p, x.contorno));
  if (conBorde) return conBorde.id;
  let mejor: number | null = null;
  let d = Infinity;
  for (const x of lotes) {
    if (x.latitud === null || x.longitud === null) continue;
    const e = Math.hypot(x.latitud - p[0], x.longitud - p[1]);
    if (e < d) { d = e; mejor = x.id; }
  }
  return mejor;
}

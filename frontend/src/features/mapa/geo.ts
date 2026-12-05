export type Punto = [number, number]; // [lat, lng]

/** Primer polígono de un KML (Google Earth, Avenza, GPS): coordenadas "lng,lat[,alt]". */
export function poligonoDeKml(texto: string): Punto[] | null {
  const doc = new DOMParser().parseFromString(texto, 'application/xml');
  const nodo = doc.querySelector('Polygon coordinates') ?? doc.querySelector('LinearRing coordinates') ?? doc.querySelector('coordinates');
  if (!nodo?.textContent) return null;
  const puntos = nodo.textContent.trim().split(/\s+/).map((par) => par.split(',').map(Number))
    .filter((p) => p.length >= 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]))
    .map(([lng, lat]) => [lat, lng] as Punto);
  if (puntos.length > 1 && puntos[0][0] === puntos[puntos.length - 1][0] && puntos[0][1] === puntos[puntos.length - 1][1]) puntos.pop();
  return puntos.length >= 3 ? puntos : null;
}

/** Área en hectáreas (misma fórmula que el backend). */
export function hectareas(puntos: Punto[]): number {
  const r = 6378137;
  let suma = 0;
  puntos.forEach((a, i) => {
    const b = puntos[(i + 1) % puntos.length];
    const rad = Math.PI / 180;
    suma += (b[1] - a[1]) * rad * (2 + Math.sin(a[0] * rad) + Math.sin(b[0] * rad));
  });
  return Math.abs((suma * r * r) / 2) / 10000;
}

export const COLOR_CULTIVO: Record<string, string> = {
  Soya: '#2f855a', Maíz: '#d69e2e', Sorgo: '#c05621', Trigo: '#b7791f', Girasol: '#ecc94b', Chía: '#4a5568', Arroz: '#38a169', Frijol: '#975a16',
};

/** "400.000 m² · 40,00 ha": la superficie en las dos unidades que usa el agricultor. */
export function superficieTexto(ha: number): string {
  const m2 = Math.round(ha * 10000).toLocaleString('es-BO');
  return `${m2} m² · ${ha.toLocaleString('es-BO', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ha`;
}

/** Inserta un punto después del índice dado (para agregar vértices en el medio de un lado). */
export const insertarPunto = (puntos: Punto[], despuesDe: number, punto: Punto): Punto[] =>
  [...puntos.slice(0, despuesDe + 1), punto, ...puntos.slice(despuesDe + 1)];

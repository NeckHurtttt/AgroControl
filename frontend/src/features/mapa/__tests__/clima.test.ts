import { describe, expect, it } from 'vitest';
import { ventanasDeFumigacion } from '../clima';
import { hectareas, poligonoDeKml } from '../geo';

const horas = (n: number, base: Partial<Record<string, number>>) => {
  const time = Array.from({ length: n }, (_, i) => new Date(Date.UTC(2099, 0, 1, i)).toISOString().slice(0, 16));
  const serie = (k: string, v: number) => Array.from({ length: n }, () => base[k] ?? v);
  return { time, temperature_2m: serie('t', 25), relative_humidity_2m: serie('h', 70), precipitation_probability: serie('pp', 0),
    precipitation: serie('p', 0), wind_speed_10m: serie('w', 8), wind_gusts_10m: serie('g', 15) };
};

describe('ventanas de fumigación', () => {
  it('con buen tiempo todo el día es una sola ventana', () => {
    expect(ventanasDeFumigacion(horas(10, {}))).toHaveLength(1);
  });
  it('con viento fuerte no hay ventana', () => {
    expect(ventanasDeFumigacion(horas(10, { w: 25 }))).toHaveLength(0);
  });
  it('si llueve en las próximas horas no se fumiga antes', () => {
    const h = horas(10, {});
    h.precipitation_probability[5] = 80;
    const v = ventanasDeFumigacion(h);
    expect(v.every((x) => x.hasta < h.time[3] || x.desde > h.time[5])).toBe(true);
  });
});

describe('KML', () => {
  it('lee el polígono y calcula el área', () => {
    const kml = `<kml><Placemark><Polygon><outerBoundaryIs><LinearRing><coordinates>
      -63.25,-17.33,0 -63.2406,-17.33,0 -63.2406,-17.339,0 -63.25,-17.339,0 -63.25,-17.33,0
    </coordinates></LinearRing></outerBoundaryIs></Polygon></Placemark></kml>`;
    const p = poligonoDeKml(kml);
    expect(p).toHaveLength(4);
    expect(p![0]).toEqual([-17.33, -63.25]);
    expect(hectareas(p!)).toBeGreaterThan(98);
    expect(hectareas(p!)).toBeLessThan(102);
  });
});

import { describe, expect, it } from 'vitest';
import { hectareas, insertarPunto, superficieTexto, type Punto } from '../geo';

describe('superficie del contorno', () => {
  it('muestra metros cuadrados y hectáreas', () => {
    expect(superficieTexto(40)).toBe('400.000 m² · 40,00 ha');
    expect(superficieTexto(0.25)).toBe('2.500 m² · 0,25 ha');
  });

  it('un cuadrado de ~100 m de lado da ~1 ha', () => {
    const lado = 100 / 111_320; // grados de latitud por 100 m
    const cuadrado: Punto[] = [[0, 0], [0, lado], [lado, lado], [lado, 0]];
    expect(hectareas(cuadrado)).toBeCloseTo(1, 1);
  });

  it('agrega un punto en el medio de un lado', () => {
    const p: Punto[] = [[0, 0], [0, 1], [1, 1]];
    expect(insertarPunto(p, 0, [0, 0.5])).toEqual([[0, 0], [0, 0.5], [0, 1], [1, 1]]);
    expect(insertarPunto(p, 2, [0.5, 0.5])).toEqual([[0, 0], [0, 1], [1, 1], [0.5, 0.5]]);
  });
});

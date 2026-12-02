import { describe, expect, it } from 'vitest';
import { seccionDe } from '../seccion';

describe('seccionDe', () => {
  it('toma solo la primera parte de la ruta, sin ids', () => {
    expect(seccionDe('/')).toBe('inicio');
    expect(seccionDe('/campanas/12/reporte')).toBe('campanas');
    expect(seccionDe('/mapa')).toBe('mapa');
  });
  it('no manda nada raro al servidor', () => {
    expect(seccionDe('/Algo%20Raro')).toBe('otra');
  });
});

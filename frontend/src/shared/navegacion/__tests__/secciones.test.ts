import { describe, expect, it } from 'vitest';
import { buscar, SECCIONES } from '../secciones';

describe('buscador de secciones', () => {
  it('encuentra por nombre sin tildes y por palabras clave', () => {
    expect(buscar(SECCIONES, 'campana')[0].seccion).toBe('campanas');
    expect(buscar(SECCIONES, 'diesel').map((s) => s.seccion)).toContain('maquinaria');
    expect(buscar(SECCIONES, 'plaga')[0].seccion).toBe('incidencias');
    expect(buscar(SECCIONES, 'zzz')).toHaveLength(0);
  });
});

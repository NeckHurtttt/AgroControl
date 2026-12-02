import { describe, expect, it } from 'vitest';
import type { Labor } from '../../labores/models/Labor';
import { laboresDelDia, limpiarLocales, saludo, totalPorDosis } from '../campoLogica';

const labor = (id: number, fechaPlan: string, estado: Labor['estado'] = 'PLANIFICADA'): Labor => ({
  id, campanaId: 1, parcelaId: 1, tipo: 'FUMIGACION', fechaPlan, fechaEjecucion: null, estado, motivoCancelacion: null,
});

describe('laboresDelDia', () => {
  const hoy = '2026-11-25';
  const labores = [
    labor(1, '2026-11-30'),
    labor(2, '2026-11-20'),
    labor(3, hoy),
    labor(4, '2026-11-10', 'EN_CURSO'),
    labor(5, '2026-12-20'),
    labor(6, '2026-11-01', 'EJECUTADA'),
    labor(7, '2026-11-01', 'CANCELADA'),
  ];

  it('ordena en curso, atrasadas, hoy y próximas; deja fuera lo hecho y lo lejano', () => {
    const r = laboresDelDia(labores, hoy);
    expect(r.map((l) => l.id)).toEqual([4, 2, 3, 1]);
    expect(r.find((l) => l.id === 2)?.diasAtraso).toBe(5);
    expect(r.find((l) => l.id === 4)?.grupo).toBe('en_curso');
  });

  it('el estado hecho en el celular sin señal pisa al del servidor', () => {
    const r = laboresDelDia(labores, hoy, { 2: 'EJECUTADA', 3: 'EN_CURSO' });
    expect(r.map((l) => l.id)).toEqual([4, 3, 1]);
  });
});

describe('limpiarLocales', () => {
  it('olvida lo que el servidor ya tiene y guarda lo que todavía no llegó', () => {
    const servidor = [labor(1, '2026-11-25', 'EJECUTADA'), labor(2, '2026-11-25', 'PLANIFICADA')];
    expect(limpiarLocales({ 1: 'EJECUTADA', 2: 'EN_CURSO', 9: 'EN_CURSO' }, servidor)).toEqual({ 2: 'EN_CURSO' });
  });
});

describe('ayudas', () => {
  it('calcula el total desde la dosis por hectárea', () => {
    expect(totalPorDosis(2.5, 45)).toBe(112.5);
    expect(totalPorDosis(1 / 3, 10)).toBe(3.33);
    expect(totalPorDosis(2, null)).toBeNull();
    expect(totalPorDosis(0, 10)).toBeNull();
  });

  it('saluda según la hora', () => {
    expect(saludo(7)).toBe('Buen día');
    expect(saludo(15)).toBe('Buenas tardes');
    expect(saludo(21)).toBe('Buenas noches');
  });
});

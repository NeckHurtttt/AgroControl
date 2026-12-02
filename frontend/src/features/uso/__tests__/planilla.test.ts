import { describe, expect, it } from 'vitest';
import { filasDeTabla, numero, tablaDeCsv } from '../planilla';

describe('planillas', () => {
  it('lee CSV con punto y coma, comillas y tildes en la cabecera', () => {
    const filas = filasDeTabla(tablaDeCsv('"Nombre";"Stock mínimo";"Precio Bs"\r\n"Urea; granulada";"200";"4,80"\r\n;;\r\n'));
    expect(filas).toEqual([{ nombre: 'Urea; granulada', stockminimo: '200', preciobs: '4,80' }]);
  });
  it('entiende números con coma decimal o miles', () => {
    expect(numero('4,80')).toBe(4.8);
    expect(numero('1.234,5')).toBe(1234.5);
    expect(numero('1,234.5')).toBe(1234.5);
    expect(numero('Bs 38')).toBe(38);
    expect(numero('')).toBeNull();
  });
});

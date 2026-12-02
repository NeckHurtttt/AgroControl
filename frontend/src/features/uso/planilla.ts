// Lee la primera hoja de un .xlsx o un .csv y devuelve filas como objetos con claves normalizadas
// ("Stock mínimo" → "stockminimo"), para aceptar planillas hechas a mano.
export type Fila = Record<string, string>;

export const normalizar = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '');

export function filasDeTabla(tabla: unknown[][]): Fila[] {
  const [cabecera, ...resto] = tabla;
  if (!cabecera) return [];
  const claves = cabecera.map((c) => normalizar(String(c ?? '')));
  return resto
    .filter((fila) => fila.some((c) => c !== null && c !== undefined && String(c).trim() !== ''))
    .map((fila) => Object.fromEntries(claves.map((k, i) => [k, fila[i] === null || fila[i] === undefined ? '' : String(fila[i]).trim()])));
}

export function tablaDeCsv(texto: string): string[][] {
  const sep = (texto.split('\n')[0].match(/;/g)?.length ?? 0) > (texto.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  const filas: string[][] = [];
  let fila: string[] = [], campo = '', comillas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') comillas = false; else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && texto[i + 1] === '\n') i++;
      fila.push(campo); filas.push(fila); fila = []; campo = '';
    } else campo += c;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  return filas;
}

/** "1.234,5" o "1234.5" → número; vacío → null. */
export function numero(v: string | undefined): number | null {
  if (!v) return null;
  const limpio = v.replace(/\s|Bs|\$/g, '');
  const n = Number(/,\d{1,4}$/.test(limpio) ? limpio.replace(/\./g, '').replace(',', '.') : limpio.replace(/,/g, ''));
  return Number.isFinite(n) ? n : null;
}

export async function leerPlanilla(archivo: File): Promise<Fila[]> {
  if (/\.csv$/i.test(archivo.name)) return filasDeTabla(tablaDeCsv(await archivo.text()));
  const { default: leer } = await import('read-excel-file');
  return filasDeTabla(await leer(archivo) as unknown[][]);
}

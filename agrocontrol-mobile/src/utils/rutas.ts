// Un parámetro de ruta siempre llega como texto (o lista): solo se acepta un entero positivo.
export function leerId(valor: string | string[] | undefined): number | null {
  if (typeof valor !== "string" || !/^[1-9]\d{0,14}$/.test(valor)) return null;
  return Number(valor);
}

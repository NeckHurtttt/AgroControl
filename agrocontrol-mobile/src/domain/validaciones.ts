// Reglas de entrada: funciones puras, se prueban sin Android ni red.
// Lo que sale de un TextInput siempre es texto; aquí se valida y se convierte.
export type PredioForm = Readonly<{ nombre: string; ubicacion: string; areaHa: string; activo: boolean }>;
export type ParcelaForm = Readonly<{ predioId: number | null; codigo: string; areaHa: string }>;
export type Errores<T> = Partial<Record<keyof T, string>>;

export type PredioDatos = Readonly<{ nombre: string; ubicacion: string; areaHa: number; activo: boolean }>;
export type ParcelaDatos = Readonly<{ predioId: number; codigo: string; areaHa: number }>;

// "12,5" → 12.5. Devuelve null si no es un número con hasta 2 decimales (nunca NaN).
export function aNumero(texto: string): number | null {
  const limpio = texto.trim().replace(",", ".");
  return /^\d{1,8}(\.\d{1,2})?$/.test(limpio) ? Number(limpio) : null;
}

export const normalizarCodigo = (codigo: string): string => codigo.trim().toUpperCase();

function errorDeArea(texto: string): string | undefined {
  if (texto.trim() === "") return "El área es obligatoria.";
  const area = aNumero(texto);
  if (area === null) return "Escriba un número con hasta 2 decimales, por ejemplo 12,5.";
  return area > 0 ? undefined : "El área debe ser mayor que cero.";
}

const sinVacios = <T,>(errores: Errores<T>): Errores<T> =>
  Object.fromEntries(Object.entries(errores).filter(([, mensaje]) => mensaje)) as Errores<T>;

export function validarPredio(form: PredioForm): Errores<PredioForm> {
  const nombre = form.nombre.trim();
  return sinVacios<PredioForm>({
    nombre: nombre.length < 3 ? "Mínimo 3 caracteres." : nombre.length > 100 ? "Máximo 100 caracteres." : undefined,
    ubicacion: form.ubicacion.trim().length > 200 ? "Máximo 200 caracteres." : undefined,
    areaHa: errorDeArea(form.areaHa),
  });
}

export function validarParcela(form: ParcelaForm, idsPredios: readonly number[]): Errores<ParcelaForm> {
  return sinVacios<ParcelaForm>({
    predioId: form.predioId === null || !idsPredios.includes(form.predioId) ? "Elija un predio de la lista." : undefined,
    codigo: /^[A-Z0-9][A-Z0-9-]{1,29}$/.test(normalizarCodigo(form.codigo))
      ? undefined
      : "De 2 a 30 letras, números o guiones. Ejemplo: P-01.",
    areaHa: errorDeArea(form.areaHa),
  });
}

// Solo se llaman después de validar: convierten el formulario en los datos que se guardan.
export function aPredioDatos(form: PredioForm): PredioDatos {
  return { nombre: form.nombre.trim(), ubicacion: form.ubicacion.trim(), areaHa: aNumero(form.areaHa) ?? 0, activo: form.activo };
}

export function aParcelaDatos(form: ParcelaForm): ParcelaDatos {
  if (form.predioId === null) throw new Error("Falta el predio");
  return { predioId: form.predioId, codigo: normalizarCodigo(form.codigo), areaHa: aNumero(form.areaHa) ?? 0 };
}

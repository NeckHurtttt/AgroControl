// Cargas hechas sin señal: quedan en el dispositivo y se envían solas cuando vuelve la conexión.
// Cada una lleva su Idempotency-Key: si el envío llegó pero la respuesta se perdió, el servidor no la repite.
export interface EnvioPendiente {
  clave: string;
  endpoint: string;
  metodo: string;
  cuerpo: string | null;
  etiqueta: string;
  creado: string;
  usuarioId?: number;
  error?: string;
}

const CLAVE = 'agrocontrol.cola';
const oyentes = new Set<() => void>();
let instantanea: EnvioPendiente[] = leer();

function leer(): EnvioPendiente[] {
  try { return JSON.parse(localStorage.getItem(CLAVE) ?? '[]') as EnvioPendiente[]; } catch { return []; }
}

function guardar(cola: EnvioPendiente[]) {
  instantanea = cola;
  try { localStorage.setItem(CLAVE, JSON.stringify(cola)); } catch { /* sin espacio: queda en memoria */ }
  oyentes.forEach((o) => o());
}

export const pendientes = () => instantanea;
export function alCambiarCola(oyente: () => void) {
  oyentes.add(oyente);
  return () => { oyentes.delete(oyente); };
}

export function encolar(envio: Omit<EnvioPendiente, 'creado'>) {
  guardar([...instantanea, { ...envio, creado: new Date().toISOString() }]);
}

export function descartar(clave: string) {
  guardar(instantanea.filter((e) => e.clave !== clave));
}

export function vaciarCola() {
  guardar([]);
}

/** Error que ve la pantalla cuando la carga quedó guardada para después. */
export class EnCola extends Error {
  constructor(etiqueta: string) {
    super(`Sin señal: "${etiqueta}" quedó guardado en el celular y se enviará solo cuando vuelva la conexión.`);
    this.name = 'EnCola';
  }
}

let enviando = false;

/** Manda lo pendiente en orden. Se detiene al primer corte de red; un rechazo del servidor queda marcado. */
export async function sincronizar(enviar: (e: EnvioPendiente) => Promise<Response>, usuarioId?: number): Promise<number> {
  if (enviando || instantanea.length === 0) return 0;
  enviando = true;
  let enviados = 0;
  try {
    for (const envio of [...instantanea]) {
      // Solo se manda con la sesión de quien lo cargó
      if (envio.error || (envio.usuarioId !== undefined && envio.usuarioId !== usuarioId)) continue;
      let respuesta: Response;
      try {
        respuesta = await enviar(envio);
      } catch {
        break; // sigue sin señal
      }
      if (respuesta.ok) {
        descartar(envio.clave);
        enviados++;
      } else if (respuesta.status === 401 || respuesta.status === 408 || respuesta.status === 429 || respuesta.status >= 500) {
        break; // sesión vencida o servidor ocupado: se reintenta después
      } else {
        let detalle = `Error ${respuesta.status}`;
        try { detalle = ((await respuesta.json()) as { detail?: string }).detail ?? detalle; } catch { /* sin cuerpo */ }
        guardar(instantanea.map((e) => (e.clave === envio.clave ? { ...e, error: detalle } : e)));
      }
    }
  } finally {
    enviando = false;
  }
  return enviados;
}

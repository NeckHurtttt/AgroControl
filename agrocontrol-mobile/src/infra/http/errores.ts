// status 0 = no hubo respuesta HTTP (sin red, URL equivocada o tiempo agotado).
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly campos: Readonly<Record<string, string>> = {},
  ) {
    super(message);
    this.name = "ApiError";
  }
}

const POR_ESTADO: Record<number, string> = {
  400: "El servidor rechazó los datos.",
  401: "Su sesión no es válida. Inicie sesión de nuevo.",
  403: "Su rol no tiene permiso para esta operación.",
  404: "El registro no existe en el servidor.",
  409: "La operación choca con el estado actual de los datos.",
  413: "El archivo es demasiado grande.",
  500: "Error interno del servidor.",
};

// El backend responde ProblemDetail: { detail, errores? }.
export function errorDeRespuesta(status: number, cuerpo: unknown): ApiError {
  const datos = (cuerpo && typeof cuerpo === "object" ? cuerpo : {}) as { detail?: unknown; errores?: unknown };
  const campos = datos.errores && typeof datos.errores === "object" ? (datos.errores as Record<string, string>) : {};
  const detalle = typeof datos.detail === "string" && datos.detail ? datos.detail : (POR_ESTADO[status] ?? "Respuesta inesperada.");
  const deCampos = Object.values(campos).join(" ");
  return new ApiError(status, deCampos ? `${detalle}: ${deCampos}` : detalle, campos);
}

export function mensajeDe(error: unknown): string {
  if (error instanceof ApiError) return error.status ? `HTTP ${error.status}: ${error.message}` : error.message;
  return error instanceof Error ? error.message : "Error inesperado";
}

// 409 al editar: otro usuario guardó una versión más nueva mientras este formulario estaba abierto.
export const esConflicto = (error: unknown): boolean => error instanceof ApiError && error.status === 409;

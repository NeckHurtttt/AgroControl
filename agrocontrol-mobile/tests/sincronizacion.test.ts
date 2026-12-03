import { describe, expect, it, vi } from "vitest";
import { ApiError } from "../src/infra/http/errores";
import {
  bajaEnConflicto,
  bajaYaAplicada,
  conReintentos,
  detieneLaRonda,
  esReintentable,
  esperaMs,
  nuevaClave,
} from "../src/offline/politicaSync";

// Pregunta 22: reglas de la cola offline (reintento, idempotencia, duplicados y conflictos).
describe("Política de sincronización", () => {
  it("solo reintenta fallos transitorios: sin red, 408, 429 y 5xx", () => {
    for (const status of [0, 408, 429, 500, 503]) expect(esReintentable(new ApiError(status, "x"))).toBe(true);
    for (const status of [400, 401, 403, 404, 409, 422]) expect(esReintentable(new ApiError(status, "x"))).toBe(false);
    expect(esReintentable(new Error("cualquier otra cosa"))).toBe(false);
  });

  it("espera exponencial con tope de 15 s", () => {
    expect([1, 2, 3, 4, 5, 9].map(esperaMs)).toEqual([1000, 2000, 4000, 8000, 15000, 15000]);
  });

  it("reintenta un 503 y termina bien al segundo intento, reutilizando el mismo envío", async () => {
    const esperas: number[] = [];
    const accion = vi.fn().mockRejectedValueOnce(new ApiError(503, "caído")).mockResolvedValueOnce("ok");
    await expect(conReintentos(accion, { esperar: async (ms) => void esperas.push(ms) })).resolves.toBe("ok");
    expect(accion).toHaveBeenCalledTimes(2);
    expect(esperas).toEqual([1000]);
  });

  it("un 409 NO se reintenta: el conflicto lo decide una persona", async () => {
    const accion = vi.fn().mockRejectedValue(new ApiError(409, "versión vieja"));
    await expect(conReintentos(accion, { esperar: async () => {} })).rejects.toMatchObject({ status: 409 });
    expect(accion).toHaveBeenCalledOnce();
  });

  it("se rinde tras 3 intentos sin red y la ronda se detiene", async () => {
    const accion = vi.fn().mockRejectedValue(new ApiError(0, "sin red"));
    const error = await conReintentos(accion, { esperar: async () => {} }).catch((e: unknown) => e);
    expect(accion).toHaveBeenCalledTimes(3);
    expect(detieneLaRonda(error)).toBe(true);
    expect(detieneLaRonda(new ApiError(409, "x"))).toBe(false);
  });

  it("cada cambio recibe una clave distinta y válida para IdempotenciaFilter (8 a 80 caracteres)", () => {
    const claves = new Set(Array.from({ length: 200 }, () => nuevaClave()));
    expect(claves.size).toBe(200);
    for (const c of claves) expect(c.length).toBeGreaterThanOrEqual(8), expect(c.length).toBeLessThanOrEqual(80);
  });

  it("sin crypto.randomUUID también genera una clave válida", () => {
    vi.stubGlobal("crypto", undefined);
    try {
      const clave = nuevaClave(1_700_000_000_000, () => 0.5);
      expect(clave).toMatch(/^movil-[a-z0-9]+-[0-9a-f]{24}$/);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("un DELETE repetido que recibe 404 cuenta como baja cumplida", () => {
    expect(bajaYaAplicada(new ApiError(404, "no existe"))).toBe(true);
    expect(bajaYaAplicada(new ApiError(409, "tiene parcelas"))).toBe(false);
  });

  it("no borra si otro usuario cambió el predio después de marcarlo (sin sobrescritura silenciosa)", () => {
    expect(bajaEnConflicto(3, 3)).toBe(false);
    expect(bajaEnConflicto(3, 4)).toBe(true);
  });
});

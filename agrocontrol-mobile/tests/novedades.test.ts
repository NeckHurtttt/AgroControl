import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { olvidarNovedades, quienCambio, recibirNovedades, RESALTADO_MS, textoNovedad, type Novedad } from "../src/hooks/novedades";
import { escucharRefresco, leerPulso, marcarPulso, reiniciarPulso } from "../src/hooks/pulsoVivo";

const nov = (p: Partial<Novedad>): Novedad => ({
  id: 1, entidad: "PREDIO", idEntidad: 4, accion: "CREAR", usuarioId: 2, usuario: "Tito", fecha: "2026-12-08T20:00:00", ...p,
});

describe("novedades en vivo", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    olvidarNovedades();
    reiniciarPulso();
  });
  afterEach(() => vi.useRealTimers());

  it("arma el texto con quién y qué", () => {
    expect(textoNovedad(nov({}))).toBe("Tito agregó un predio.");
    expect(textoNovedad(nov({ entidad: "PARCELA", accion: "ACTUALIZAR" }))).toBe("Tito editó una parcela.");
    expect(textoNovedad(nov({ usuario: null, entidad: "RARO", accion: "X" }))).toBe("Otro usuario actualizó un registro.");
  });

  it("avisa con nombre, recuerda quién cambió y pide refrescar las pantallas", () => {
    const refresco = vi.fn();
    const dejar = escucharRefresco(refresco);
    recibirNovedades([nov({})], 1);
    expect(leerPulso().mensaje).toBe("Tito agregó un predio.");
    expect(quienCambio("PREDIO", 4)).toBe("Tito");
    expect(refresco).toHaveBeenCalledOnce();
    dejar();
  });

  it("ignora los cambios propios", () => {
    recibirNovedades([nov({ usuarioId: 1 })], 1);
    expect(leerPulso().mensaje).toBeNull();
    expect(quienCambio("PREDIO", 4)).toBeNull();
  });

  it("un cambio detectado por comparación no tapa el aviso con nombre", () => {
    recibirNovedades([nov({})], 1);
    marcarPulso(true);
    expect(leerPulso().mensaje).toBe("Tito agregó un predio.");
    vi.advanceTimersByTime(RESALTADO_MS);
    marcarPulso(true);
    expect(leerPulso().mensaje).toBeNull();
  });
});

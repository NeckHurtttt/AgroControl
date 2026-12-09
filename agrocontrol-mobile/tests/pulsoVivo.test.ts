import { beforeEach, describe, expect, it } from "vitest";
import { haceCuanto, leerPulso, marcarPulso, reiniciarPulso } from "../src/hooks/pulsoVivo";

describe("pulso en vivo", () => {
  beforeEach(() => reiniciarPulso());

  it("registra la última respuesta sin marcar novedad", () => {
    marcarPulso(false, 1000);
    expect(leerPulso()).toEqual({ ultima: 1000, novedad: null, mensaje: null });
  });

  it("marca novedad cuando el refresco trae algo distinto y la conserva después", () => {
    marcarPulso(true, 2000);
    marcarPulso(false, 7000);
    expect(leerPulso()).toEqual({ ultima: 7000, novedad: 2000, mensaje: null });
  });

  it("al cerrar sesión se olvida todo", () => {
    marcarPulso(true, 2000);
    reiniciarPulso();
    expect(leerPulso()).toEqual({ ultima: null, novedad: null, mensaje: null });
  });

  it("escribe el tiempo transcurrido", () => {
    expect(haceCuanto(0, 3400)).toBe("hace 3 s");
    expect(haceCuanto(0, 125000)).toBe("hace 2 min");
    expect(haceCuanto(5000, 0)).toBe("hace 0 s");
  });
});

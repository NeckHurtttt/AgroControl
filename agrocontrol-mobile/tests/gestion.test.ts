import { describe, expect, it } from "vitest";
import { bs, primeraUbicada, puedeTrabajarLabores, puedeVer, ventanasDeFumigacion } from "../src/domain/gestion";
import { paginaMapa } from "../src/infra/mapa/paginaMapa";

const horas = (n: number, cambios: Partial<Record<string, number[]>> = {}) => {
  const llenar = (v: number) => Array<number>(n).fill(v);
  return {
    time: Array.from({ length: n }, (_, i) => `2026-12-02T${String(i).padStart(2, "0")}:00`),
    temperature_2m: llenar(24), relative_humidity_2m: llenar(70), precipitation_probability: llenar(0),
    precipitation: llenar(0), wind_speed_10m: llenar(8), wind_gusts_10m: llenar(15), ...cambios,
  };
};

describe("Gestión", () => {
  it("escribe montos en bolivianos", () => {
    expect(bs(288524.4)).toBe("Bs 288.524");
    expect(bs(-1500)).toBe("Bs -1.500");
    expect(bs(0)).toBe("Bs 0");
    expect(bs(null)).toBe("—");
  });
  it("el operario no ve finanzas ni personal, pero sí trabaja labores", () => {
    expect(puedeVer("OPERARIO", "finanzas")).toBe(false);
    expect(puedeVer("OPERARIO", "personal")).toBe(false);
    expect(puedeVer("JEFE DE CAMPO", "finanzas")).toBe(true);
    expect(puedeVer(undefined, "labores")).toBe(false);
    expect(puedeTrabajarLabores("OPERARIO")).toBe(true);
    expect(puedeTrabajarLabores("SUPERVISOR")).toBe(false);
  });
  it("busca la primera parcela con ubicación", () => {
    const p = { id: 1, codigo: "P", predio: "X", areaHa: 1, contorno: null, cultivo: null };
    expect(primeraUbicada([{ ...p, latitud: null, longitud: null }])).toBeNull();
    expect(primeraUbicada([{ ...p, latitud: null, longitud: null }, { ...p, id: 2, latitud: -17, longitud: -63 }])?.id).toBe(2);
  });
});

describe("Ventanas de fumigación", () => {
  it("une las horas buenas desde ahora", () => {
    expect(ventanasDeFumigacion(horas(6), "2026-12-02T02")).toEqual([{ desde: "2026-12-02T02:00", hasta: "2026-12-02T05:00", horas: 4 }]);
  });
  it("descarta viento fuerte y las 2 horas previas a la lluvia", () => {
    expect(ventanasDeFumigacion(horas(6, { wind_speed_10m: Array(6).fill(22) }), "2026-12-02T00")).toEqual([]);
    expect(ventanasDeFumigacion(horas(6, { precipitation: [0, 0, 0, 0, 5, 5] }), "2026-12-02T00")).toEqual([{ desde: "2026-12-02T00:00", hasta: "2026-12-02T01:00", horas: 2 }]);
  });
});

describe("Página del mapa", () => {
  it("no deja que un nombre cierre el script", () => {
    const html = paginaMapa({ parcelas: [], incidencias: [{ id: 1, tipo: "PLAGA", estado: "ABIERTA", descripcion: "</script><img src=x>", latitud: -17, longitud: -63 }] });
    expect(html).not.toContain("</script><img");
  });
});

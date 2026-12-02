import { describe, expect, it } from "vitest";
import { aNumero, aParcelaDatos, aPredioDatos, validarParcela, validarPredio } from "../src/domain/validaciones";
import { leerId } from "../src/utils/rutas";

describe("Conversión de texto", () => {
  it("acepta coma y punto", () => {
    expect(aNumero("12,5")).toBe(12.5);
    expect(aNumero(" 30.25 ")).toBe(30.25);
  });
  it.each(["", "abc", "1e5", "-3", "1,234", "Infinity"])("rechaza %j sin producir NaN", (t) => expect(aNumero(t)).toBeNull());
});

describe("Formularios", () => {
  it("predio vacío da errores y uno válido no", () => {
    expect(Object.keys(validarPredio({ nombre: "", ubicacion: "", areaHa: "", activo: true }))).toEqual(["nombre", "areaHa"]);
    expect(validarPredio({ nombre: "San José", ubicacion: "", areaHa: "10", activo: true })).toEqual({});
  });
  it("área cero no pasa", () => {
    expect(validarPredio({ nombre: "San José", ubicacion: "", areaHa: "0", activo: true }).areaHa).toContain("mayor");
  });
  it("la parcela exige un predio de la lista", () => {
    expect(validarParcela({ predioId: 9, codigo: "P-01", areaHa: "5" }, [1, 2]).predioId).toBeDefined();
    expect(validarParcela({ predioId: 1, codigo: "P-01", areaHa: "5" }, [1, 2])).toEqual({});
  });
  it("entrega tipos correctos", () => {
    expect(aPredioDatos({ nombre: " A B ", ubicacion: " ", areaHa: "7,5", activo: false })).toEqual({ nombre: "A B", ubicacion: "", areaHa: 7.5, activo: false });
    expect(aParcelaDatos({ predioId: 1, codigo: " p-01 ", areaHa: "5" })).toEqual({ predioId: 1, codigo: "P-01", areaHa: 5 });
  });
});

describe("Identificador de ruta", () => {
  it("solo acepta enteros positivos", () => {
    expect(leerId("12")).toBe(12);
    for (const malo of [undefined, "", "0", "-1", "abc", "1.5", "12abc", ["1", "2"]]) expect(leerId(malo)).toBeNull();
  });
});

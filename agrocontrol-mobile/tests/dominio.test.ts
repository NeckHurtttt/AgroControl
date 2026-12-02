import { describe, expect, it } from "vitest";
import { PARCELAS, PREDIOS } from "../src/data/demoData";
import { motivoRechazo, parcelasDe, puedeEliminarPredio } from "../src/domain/reglas";
import { agroReducer, estadoInicial, siguienteId } from "../src/state/agroReducer";

describe("Relación Predio 1—N Parcela", () => {
  it("San José tiene dos parcelas y Nuevo Horizonte ninguna", () => {
    expect(parcelasDe(1, PARCELAS)).toHaveLength(2);
    expect(parcelasDe(4, PARCELAS)).toHaveLength(0);
  });
  it("solo se elimina un predio sin parcelas", () => {
    expect(puedeEliminarPredio(1, PARCELAS)).toBe(false);
    expect(agroReducer(estadoInicial, { type: "PREDIO_ELIMINAR", id: 1 })).toBe(estadoInicial);
    expect(agroReducer(estadoInicial, { type: "PREDIO_ELIMINAR", id: 4 }).predios).toHaveLength(3);
  });
  it("el código se repite entre predios pero no dentro del mismo", () => {
    expect(motivoRechazo({ predioId: 1, codigo: "P-01" }, PREDIOS, PARCELAS)).toContain("P-01");
    expect(motivoRechazo({ predioId: 4, codigo: "P-01" }, PREDIOS, PARCELAS)).toBeNull();
  });
  it("rechaza un predio inexistente", () => {
    expect(motivoRechazo({ predioId: 99, codigo: "X-1" }, PREDIOS, PARCELAS)).toContain("no existe");
  });
});

describe("Reducer", () => {
  it("mover una parcela la saca de un predio y la pone en el otro, sin mutar el estado anterior", () => {
    const parcela = PARCELAS[0];
    const nuevo = agroReducer(estadoInicial, { type: "PARCELA_EDITAR", parcela: { ...parcela, predioId: 4 } });
    expect(parcelasDe(1, nuevo.parcelas)).toHaveLength(1);
    expect(parcelasDe(4, nuevo.parcelas)).toHaveLength(1);
    expect(parcelasDe(1, estadoInicial.parcelas)).toHaveLength(2);
    expect(nuevo.parcelas).not.toBe(estadoInicial.parcelas);
  });
  it("no mueve una parcela a un predio inactivo", () => {
    const parcela = { ...PARCELAS[0], predioId: 3, codigo: "Z-9" };
    expect(agroReducer(estadoInicial, { type: "PARCELA_EDITAR", parcela })).toBe(estadoInicial);
  });
  it("genera el siguiente id", () => expect(siguienteId(PREDIOS)).toBe(5));
});

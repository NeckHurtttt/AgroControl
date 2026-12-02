import { createContext, useContext, useReducer, type Dispatch, type ReactNode } from "react";
import { agroReducer, estadoInicial, type AgroAction, type AgroState } from "./agroReducer";

type Valor = AgroState & { dispatch: Dispatch<AgroAction> };
const AgroContext = createContext<Valor | null>(null);

// Única fuente de verdad de los datos LOCALES: viven en memoria y se pierden al cerrar la app.
export function AgroProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(agroReducer, estadoInicial);
  return <AgroContext.Provider value={{ ...state, dispatch }}>{children}</AgroContext.Provider>;
}

export function useAgro(): Valor {
  const valor = useContext(AgroContext);
  if (!valor) throw new Error("useAgro necesita AgroProvider");
  return valor;
}

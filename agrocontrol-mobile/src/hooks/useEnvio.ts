import { useRef, useState } from "react";
import { mensajeDe } from "../infra/http/errores";
import { registrarError } from "../infra/log/registro";

// Evita envíos dobles: el ref bloquea al instante, antes de que React vuelva a dibujar el botón apagado.
export function useEnvio() {
  const ocupado = useRef(false);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const enviar = async (accion: () => Promise<void>) => {
    if (ocupado.current) return;
    ocupado.current = true;
    setEnviando(true);
    setError(null);
    try {
      await accion();
    } catch (e) {
      registrarError("envío", e);
      setError(mensajeDe(e));
    } finally {
      ocupado.current = false;
      setEnviando(false);
    }
  };
  return { enviando, error, enviar };
}

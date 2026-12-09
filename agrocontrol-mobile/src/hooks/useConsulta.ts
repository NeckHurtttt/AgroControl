import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { mensajeDe } from "../infra/http/errores";
import { registrarError } from "../infra/log/registro";
import { escucharRefresco, marcarPulso } from "./pulsoVivo";

// Consulta al entrar a la pantalla y, mientras siga a la vista, cada pocos segundos sin mostrar "cargando"
// (así lo que sube otro celular aparece solo). Los formularios pasan { vivo: false } para no pisar lo que se escribe.
// Consulta al entrar a la pantalla. Cada pedido lleva un número: si llega una respuesta vieja, se ignora.
// `consulta` debe venir de useCallback para no repetirse en cada render.
export const REFRESCO_MS = 5000;

export function useConsulta<T>(consulta: () => Promise<T>, { vivo = true }: { vivo?: boolean } = {}) {
  const [datos, setDatos] = useState<T | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const turno = useRef(0);
  const ultimoJson = useRef<string | null>(null);

  const recargar = useCallback(async (silencioso = false) => {
    const mio = ++turno.current;
    if (!silencioso) setCargando(true);
    try {
      const nuevos = await consulta();
      if (mio !== turno.current) return;
      const json = JSON.stringify(nuevos);
      // Solo cuenta como novedad si llegó en un refresco automático y cambió algo: lo subió otro.
      marcarPulso(silencioso && ultimoJson.current !== null && json !== ultimoJson.current);
      ultimoJson.current = json;
      setDatos(nuevos);
      setError(null);
    } catch (e) {
      if (silencioso) return; // sin señal un momento: se queda lo último que se vio
      registrarError("consulta", e);
      if (mio === turno.current) setError(mensajeDe(e));
    } finally {
      if (mio === turno.current) setCargando(false);
    }
  }, [consulta]);

  useFocusEffect(
    useCallback(() => {
      void recargar();
      const reloj = vivo ? setInterval(() => void recargar(true), REFRESCO_MS) : undefined;
      const dejar = vivo ? escucharRefresco(() => void recargar(true)) : undefined;
      return () => {
        if (reloj) clearInterval(reloj);
        dejar?.();
        turno.current++; // al salir de la pantalla, lo que llegue después ya no interesa
      };
    }, [recargar, vivo]),
  );

  const recargarVisible = useCallback(() => recargar(), [recargar]);
  return { datos, cargando, error, recargar: recargarVisible };
}

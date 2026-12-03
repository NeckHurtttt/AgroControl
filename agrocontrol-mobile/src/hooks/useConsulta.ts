import { useCallback, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { mensajeDe } from "../infra/http/errores";
import { registrarError } from "../infra/log/registro";

// Consulta al entrar a la pantalla. Cada pedido lleva un número: si llega una respuesta vieja, se ignora.
// `consulta` debe venir de useCallback para no repetirse en cada render.
export function useConsulta<T>(consulta: () => Promise<T>) {
  const [datos, setDatos] = useState<T | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const turno = useRef(0);

  const recargar = useCallback(async () => {
    const mio = ++turno.current;
    setCargando(true);
    try {
      const nuevos = await consulta();
      if (mio !== turno.current) return;
      setDatos(nuevos);
      setError(null);
    } catch (e) {
      registrarError("consulta", e);
      if (mio === turno.current) setError(mensajeDe(e));
    } finally {
      if (mio === turno.current) setCargando(false);
    }
  }, [consulta]);

  useFocusEffect(
    useCallback(() => {
      void recargar();
      return () => {
        turno.current++; // al salir de la pantalla, lo que llegue después ya no interesa
      };
    }, [recargar]),
  );

  return { datos, cargando, error, recargar };
}

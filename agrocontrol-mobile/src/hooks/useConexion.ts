import NetInfo from "@react-native-community/netinfo";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { registrarError } from "../infra/log/registro";
import { escucharRed, estadoRed, fijarEstadoRed } from "../infra/red/estadoRed";
import { contarPendientes, sincronizar, type ResultadoSync } from "../offline/cache";

// Se monta UNA vez (en el layout raíz): Android avisa cada cambio de red y se guarda en estadoRed.
// Se usa isConnected (hay Wi-Fi o datos) y no isInternetReachable, porque el backend suele estar en la red
// local del campo, sin salida a internet: "sin internet" no significa "sin backend".
export function useVigilarRed(): void {
  useEffect(() => NetInfo.addEventListener((estado) => fijarEstadoRed(estado.isConnected ?? null)), []);
}

// Estado de red para dibujar la pantalla (true / false / null = aún no se sabe).
// useSyncExternalStore: React lee el valor externo sin quedar desfasado entre render y suscripción.
export function useConexion(): boolean | null {
  return useSyncExternalStore(escucharRed, estadoRed);
}

export type AvisoSync = { tipo: "info" | "error"; texto: string };

export function textoDeResultado(r: ResultadoSync): AvisoSync {
  const lineas = [`${r.correctos} cambio(s) confirmados por el servidor.`, ...r.fallidos.map((f) => `Sigue pendiente · ${f}`)];
  return { tipo: r.fallidos.length > 0 ? "error" : "info", texto: lineas.join("\n") };
}

// Al VOLVER la red (o al abrir la app ya conectada) envía la cola si tiene algo. No hace nada si está vacía.
// sincronizar() no admite dos rondas a la vez, así que no choca con el botón manual de la pantalla Sin conexión.
export function useSincronizacionAutomatica(): { aviso: AvisoSync | null; cerrar: () => void } {
  const conectado = useConexion();
  const anterior = useRef<boolean | null>(null);
  const [aviso, setAviso] = useState<AvisoSync | null>(null);

  useEffect(() => {
    const antes = anterior.current;
    anterior.current = conectado;
    if (conectado !== true || antes === true) return;
    let vigente = true;
    void (async () => {
      try {
        if ((await contarPendientes()) === 0) return;
        const r = await sincronizar();
        if (vigente) setAviso({ ...textoDeResultado(r), texto: `Conexión recuperada. ${textoDeResultado(r).texto}` });
      } catch (e) {
        const entrada = registrarError("sincronización automática", e);
        if (vigente) setAviso({ tipo: "error", texto: `No se pudo sincronizar automáticamente: ${entrada.mensaje}` });
      }
    })();
    return () => {
      vigente = false;
    };
  }, [conectado]);

  return { aviso, cerrar: () => setAviso(null) };
}

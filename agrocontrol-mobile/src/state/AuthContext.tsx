import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { configurarConexion, conJson, limpiarUrl, pedir } from "../infra/http/apiClient";
import { ApiError } from "../infra/http/errores";
import { borrarDatosLocales } from "../offline/cache";
import { sesionStorage, type Sesion } from "../security/sesionStorage";

type LoginDto = Omit<Sesion, "url"> & { debeCambiarPassword: boolean };

type Valor = {
  sesion: Sesion | null;
  cargando: boolean; // true mientras se lee SecureStore al abrir la app
  aviso: string | null;
  esAdmin: boolean; // solo decide qué botones se ven; quien protege es el backend
  entrar: (url: string, email: string, password: string) => Promise<void>;
  salir: () => Promise<void>;
};

const AuthContext = createContext<Valor | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [sesion, setSesion] = useState<Sesion | null>(null);
  const [cargando, setCargando] = useState(true);
  const [aviso, setAviso] = useState<string | null>(null);

  // El servidor respondió 401 (token vencido o inválido): se borra el token y las rutas privadas mandan al login.
  const expirar = useCallback(() => {
    configurarConexion({ token: null });
    setSesion(null);
    setAviso("Su sesión venció. Inicie sesión de nuevo.");
    void sesionStorage.borrar().catch(() => {});
  }, []);

  useEffect(() => {
    sesionStorage
      .leer()
      .then((guardada) => {
        if (!guardada) return;
        configurarConexion({ url: guardada.url, token: guardada.token, alExpirar: expirar });
        setSesion(guardada);
      })
      .catch(() => {}) // almacén ilegible: se trata como sin sesión
      .finally(() => setCargando(false));
  }, [expirar]);

  const entrar = async (urlEscrita: string, email: string, password: string) => {
    const url = limpiarUrl(urlEscrita);
    configurarConexion({ url, token: null, alExpirar: expirar });
    const dto = await pedir<LoginDto>("/api/auth/login", conJson("POST", { email: email.trim(), password }));
    if (dto.debeCambiarPassword) throw new ApiError(0, "Cambie su contraseña en la web antes de usar la app.");
    // Otro usuario u otro servidor: no debe ver ni sincronizar los datos guardados del anterior
    const clave = `${url}#${dto.usuarioId}`;
    if ((await sesionStorage.leerUltimoUsuario()) !== clave) await borrarDatosLocales();
    await sesionStorage.guardarUltimoUsuario(clave);
    const nueva: Sesion = { token: dto.token, usuarioId: dto.usuarioId, nombreCompleto: dto.nombreCompleto, rol: dto.rol, url };
    await sesionStorage.guardar(nueva);
    configurarConexion({ token: nueva.token });
    setAviso(null);
    setSesion(nueva);
  };

  const salir = async () => {
    await sesionStorage.borrar();
    configurarConexion({ token: null });
    setAviso(null);
    setSesion(null);
    await borrarDatosLocales();
  };

  return (
    <AuthContext.Provider value={{ sesion, cargando, aviso, esAdmin: sesion?.rol === "ADMINISTRADOR", entrar, salir }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): Valor {
  const valor = useContext(AuthContext);
  if (!valor) throw new Error("useAuth necesita AuthProvider");
  return valor;
}

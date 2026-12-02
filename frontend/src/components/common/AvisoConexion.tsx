import { CloudUpload, WifiOff } from 'lucide-react';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { sincronizarCola } from '../../api/apiClient';
import { alCambiarConexion, estaSinConexion } from '../../shared/utils/cacheDatos';
import { alCambiarCola, descartar, pendientes } from '../../shared/utils/colaEnvios';

export default function AvisoConexion() {
  const sinConexion = useSyncExternalStore(alCambiarConexion, estaSinConexion);
  const cola = useSyncExternalStore(alCambiarCola, pendientes);
  const [verDetalle, setVerDetalle] = useState(false);

  // Envía lo pendiente al abrir, al volver la señal y cada 30 s mientras quede algo
  useEffect(() => {
    const intentar = () => { sincronizarCola().catch(() => undefined); };
    intentar();
    window.addEventListener('online', intentar);
    const reloj = window.setInterval(() => { if (pendientes().length > 0) intentar(); }, 30000);
    return () => { window.removeEventListener('online', intentar); window.clearInterval(reloj); };
  }, []);

  const conError = cola.filter((e) => e.error);
  return (
    <>
      {sinConexion && (
        <div className="aviso-conexion" role="status">
          <WifiOff size={16} aria-hidden />Sin conexión: se muestran los últimos datos cargados. Lo que cargue se guarda y se envía después.
        </div>
      )}
      {cola.length > 0 && (
        <div className={`aviso-conexion aviso-cola${conError.length ? ' aviso-cola--error' : ''}`} role="status">
          <CloudUpload size={16} aria-hidden />
          {cola.length - conError.length > 0 && <>{cola.length - conError.length} carga(s) esperando señal para enviarse. </>}
          {conError.length > 0 && <>{conError.length} no se pudieron guardar. </>}
          <button type="button" className="btn-link" onClick={() => { sincronizarCola().catch(() => undefined); }}>Enviar ahora</button>
          <button type="button" className="btn-link" onClick={() => setVerDetalle((v) => !v)}>{verDetalle ? 'Ocultar' : 'Ver'}</button>
          {verDetalle && (
            <ul className="cola-detalle">
              {cola.map((e) => (
                <li key={e.clave}>
                  {e.etiqueta} · {new Date(e.creado).toLocaleString('es-BO')}
                  {e.error && <> · <strong>{e.error}</strong> <button type="button" className="btn-link" onClick={() => descartar(e.clave)}>Descartar</button></>}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}

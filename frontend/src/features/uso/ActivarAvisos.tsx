import { useEffect, useState } from 'react';
import { apiFetch } from '../../api/apiClient';
import Button from '../../components/ui/Button';

const base64AUint8 = (b64: string) => {
  const s = atob(b64.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64.length % 4)) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};

type Estado = 'no-soportado' | 'bloqueado' | 'apagado' | 'activo' | 'cargando';

// Avisos en este celular o PC: labores asignadas, incidencias graves, pagos, mantenimiento y resumen semanal.
export default function ActivarAvisos() {
  const soportado = typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const [estado, setEstado] = useState<Estado>(() => (!soportado ? 'no-soportado' : Notification.permission === 'denied' ? 'bloqueado' : 'cargando'));
  const [mensaje, setMensaje] = useState('');

  useEffect(() => {
    if (estado !== 'cargando') return;
    navigator.serviceWorker.getRegistration().then((reg) => reg?.pushManager.getSubscription())
      .then((sub) => setEstado(sub ? 'activo' : 'apagado')).catch(() => setEstado('apagado'));
  }, [estado]);

  const activar = async () => {
    setMensaje('');
    try {
      const permiso = await Notification.requestPermission();
      if (permiso !== 'granted') { setEstado(permiso === 'denied' ? 'bloqueado' : 'apagado'); return; }
      const reg = await navigator.serviceWorker.ready;
      const { clave } = await apiFetch<{ clave: string }>('/push/clave-publica');
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64AUint8(clave) });
      await apiFetch('/push/suscripciones', { method: 'POST', body: JSON.stringify(sub.toJSON()) });
      setEstado('activo');
      await apiFetch('/push/prueba', { method: 'POST' });
      setMensaje('Listo: le mandamos un aviso de prueba.');
    } catch (err) {
      setMensaje(err instanceof Error ? err.message : 'No se pudieron activar los avisos');
    }
  };

  const apagar = async () => {
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await apiFetch('/push/suscripciones', { method: 'DELETE', body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => undefined);
      await sub.unsubscribe();
    }
    setEstado('apagado');
  };

  if (estado === 'no-soportado' || estado === 'cargando' || estado === 'activo' && !mensaje) {
    return estado === 'activo' ? <p className="muted avisos-linea">🔔 Avisos activos en este dispositivo · <button type="button" className="btn-link" onClick={apagar}>Apagar</button></p> : null;
  }
  return (
    <div className="aviso-clima aviso-clima--ok avisos-linea">
      {estado === 'bloqueado'
        ? 'Los avisos están bloqueados en este navegador: habilítelos en la configuración del sitio.'
        : estado === 'activo' ? mensaje
          : <>🔔 Reciba avisos en este celular (labores asignadas, incidencias graves, pagos y el resumen del lunes). <Button size="sm" type="button" onClick={activar}>Activar avisos</Button></>}
      {mensaje && estado !== 'activo' && <span> {mensaje}</span>}
    </div>
  );
}

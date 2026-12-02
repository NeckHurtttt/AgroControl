import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { apiFetch } from '../../../api/apiClient';
import Button from '../../../components/ui/Button';

// Doble factor: además de la contraseña, un código de 6 dígitos de Google Authenticator, Authy o Microsoft Authenticator.
export default function DobleFactorPanel() {
  const [activo, setActivo] = useState<boolean | null>(null);
  const [alta, setAlta] = useState<{ secreto: string; qr: string } | null>(null);
  const [codigo, setCodigo] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ activo: boolean }>('/auth/2fa').then((r) => setActivo(r.activo)).catch(() => setActivo(false));
  }, []);

  const empezar = async () => {
    setError('');
    const r = await apiFetch<{ secreto: string; enlace: string }>('/auth/2fa/iniciar', { method: 'POST' });
    setAlta({ secreto: r.secreto, qr: await QRCode.toDataURL(r.enlace, { margin: 1, width: 220 }) });
  };

  const confirmar = async (accion: 'activar' | 'desactivar') => {
    setError(''); setMensaje('');
    try {
      await apiFetch(`/auth/2fa/${accion}`, { method: 'POST', body: JSON.stringify({ codigo }) });
      setActivo(accion === 'activar');
      setAlta(null); setCodigo('');
      setMensaje(accion === 'activar' ? 'Doble factor activado: desde ahora el login pide el código.' : 'Doble factor desactivado.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Código incorrecto');
    }
  };

  const campoCodigo = (
    <label>Código de 6 dígitos
      <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={codigo} onChange={(e) => setCodigo(e.target.value.replace(/\D/g, ''))} />
    </label>
  );

  if (activo === null) return <p className="muted">Cargando...</p>;
  return (
    <div className="doble-factor">
      <h4 className="ficha-seccion">Verificación en dos pasos</h4>
      {activo ? (
        <>
          <p>✅ Activa. Para desactivarla, ingrese un código de su app.</p>
          {campoCodigo}
          <Button variant="secondary" type="button" disabled={codigo.length !== 6} onClick={() => confirmar('desactivar')}>Desactivar</Button>
        </>
      ) : alta ? (
        <>
          <p>1. Escanee el código con Google Authenticator, Authy o Microsoft Authenticator.</p>
          <img src={alta.qr} alt="Código QR para la app autenticadora" width={220} height={220} />
          <p className="muted">¿No puede escanear? Clave: <code>{alta.secreto}</code></p>
          <p>2. Escriba el código que muestra la app:</p>
          {campoCodigo}
          <Button type="button" disabled={codigo.length !== 6} onClick={() => confirmar('activar')}>Activar</Button>
        </>
      ) : (
        <>
          <p className="muted">Protege la cuenta aunque alguien sepa su contraseña. Recomendado para el administrador.</p>
          <Button type="button" onClick={empezar}>Activar verificación en dos pasos</Button>
        </>
      )}
      {mensaje && <div className="form-success">{mensaje}</div>}
      {error && <div className="form-error">{error}</div>}
    </div>
  );
}

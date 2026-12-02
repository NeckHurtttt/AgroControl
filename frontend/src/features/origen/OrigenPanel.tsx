import { Copy, ExternalLink, Printer, QrCode, ShieldAlert, ShieldCheck } from 'lucide-react';
import QRCode from 'qrcode';
import { useEffect, useState, type FormEvent } from 'react';
import Button from '../../components/ui/Button';
import { useCarga } from '../../hooks/useCarga';
import { formatFecha } from '../../utils/formato';
import { imprimirEtiqueta } from './etiqueta';
import { enlaceOrigen, origenService, type LoteOrigen, type ProductoCampana } from './origenService';
import './origen.css';

const num = new Intl.NumberFormat('es-BO', { maximumFractionDigits: 2 });

function Qr({ texto, ancho = 132 }: { texto: string; ancho?: number }) {
  const [src, setSrc] = useState('');
  useEffect(() => {
    let vivo = true;
    QRCode.toDataURL(texto, { margin: 1, width: ancho * 2, color: { dark: '#14231b', light: '#ffffff' } })
      .then((url) => { if (vivo) setSrc(url); });
    return () => { vivo = false; };
  }, [texto, ancho]);
  return src ? <img className="origen-qr" src={src} width={ancho} height={ancho} alt="Código QR del lote" /> : <div className="origen-qr" style={{ width: ancho, height: ancho }} />;
}

function FilaCarencia({ p, onGuardado }: { p: ProductoCampana; onGuardado: () => void }) {
  const [activo, setActivo] = useState(p.principioActivo ?? '');
  const [dias, setDias] = useState(p.carenciaDias?.toString() ?? '');
  const [estado, setEstado] = useState<'' | 'guardando' | 'ok' | 'error'>('');
  const cambiado = activo !== (p.principioActivo ?? '') || dias !== (p.carenciaDias?.toString() ?? '');
  const guardar = async () => {
    setEstado('guardando');
    try {
      await origenService.carencia(p.insumoId, activo, dias.trim() === '' ? null : Number(dias));
      setEstado('ok');
      onGuardado();
    } catch {
      setEstado('error');
    }
  };
  return (
    <tr>
      <td>{p.nombre}</td>
      <td><input aria-label={`Principio activo de ${p.nombre}`} value={activo} maxLength={120} onChange={(e) => setActivo(e.target.value)} placeholder="Ej. Glifosato" /></td>
      <td><input aria-label={`Días de carencia de ${p.nombre}`} type="number" min={0} max={365} value={dias} onChange={(e) => setDias(e.target.value)} placeholder="días" className="origen-dias" /></td>
      <td>
        <Button size="sm" variant="secondary" disabled={!cambiado || estado === 'guardando'} onClick={guardar}>Guardar</Button>
        {estado === 'ok' && !cambiado && <small className="muted"> ✓</small>}
        {estado === 'error' && <small className="field-error"> No se guardó</small>}
      </td>
    </tr>
  );
}

// AgroControl Origen dentro de la ficha: emitir el QR de un lote, ver cuántas veces lo escanearon y darlo de baja.
export default function OrigenPanel({ campanaId, titulo, cosechadoT }: { campanaId: number; titulo: string; cosechadoT: number }) {
  const { datos: lotes, loading, error, recargar } = useCarga<LoteOrigen[]>((s) => origenService.lotes(campanaId, s), [], campanaId);
  const productos = useCarga<ProductoCampana[]>((s) => origenService.productos(campanaId, s), [], campanaId);

  const [abierto, setAbierto] = useState(false);
  const [toneladas, setToneladas] = useState('');
  const [destino, setDestino] = useState('');
  const [mostrarEmpresa, setMostrarEmpresa] = useState(true);
  const [mostrarUbicacion, setMostrarUbicacion] = useState(true);
  const [apiError, setApiError] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [copiado, setCopiado] = useState<number | null>(null);

  const agro = productos.datos.filter((p) => p.categoria === 'AGROQUIMICO');
  const sinCarencia = agro.filter((p) => p.carenciaDias === null).length;

  const emitir = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const t = toneladas.trim() === '' ? null : Number(toneladas);
    if (t !== null && !(t > 0)) { setApiError('Las toneladas deben ser mayores que cero.'); return; }
    try {
      setGuardando(true);
      setApiError('');
      await origenService.emitir(campanaId, { toneladas: t, destino, mostrarEmpresa, mostrarUbicacion });
      setAbierto(false);
      setToneladas('');
      setDestino('');
      recargar();
    } catch (err) {
      setApiError(err instanceof Error ? err.message : 'No se pudo emitir el QR');
    } finally {
      setGuardando(false);
    }
  };

  const copiar = async (lote: LoteOrigen) => {
    try {
      await navigator.clipboard.writeText(enlaceOrigen(lote.token));
      setCopiado(lote.id);
      setTimeout(() => setCopiado(null), 1800);
    } catch { /* sin portapapeles: el enlace igual se ve al abrirlo */ }
  };

  const alternar = async (lote: LoteOrigen) => {
    await origenService.activo(lote.id, !lote.activo);
    recargar();
  };

  return (
    <div className="entity-form origen-panel">
      <div className="barra-resultados">
        <h3 className="panel-title"><QrCode size={20} aria-hidden /> Origen del lote (QR)</h3>
        {!abierto && (
          <Button onClick={() => setAbierto(true)} disabled={cosechadoT <= 0} title={cosechadoT <= 0 ? 'Primero registre la cosecha' : undefined}>
            Emitir QR de un lote
          </Button>
        )}
      </div>
      <p className="muted origen-intro">
        El comprador escanea el código de la bolsa o del camión y ve, sin cuenta, de qué parcela salió el grano, qué se le aplicó y si se
        respetó el período de carencia. Si algo cambia después de emitirlo, la página lo avisa.
      </p>

      {cosechadoT <= 0 && <p className="muted">Disponible cuando la campaña tenga cosecha registrada.</p>}

      {abierto && (
        <form className="form-grid origen-form" onSubmit={emitir} noValidate>
          <label>
            Toneladas del lote (opcional)
            <input type="number" step="0.001" min="0" max={cosechadoT} value={toneladas} onChange={(e) => setToneladas(e.target.value)}
              placeholder={`hasta ${num.format(cosechadoT)} t`} autoFocus />
          </label>
          <label>
            Destino o comprador (opcional)
            <input value={destino} maxLength={120} onChange={(e) => setDestino(e.target.value)} placeholder="Ej. Gravetal, exportación" />
          </label>
          <label className="checkbox-field">
            <input type="checkbox" checked={mostrarEmpresa} onChange={(e) => setMostrarEmpresa(e.target.checked)} />
            Mostrar nombre de la estancia y parcela
          </label>
          <label className="checkbox-field">
            <input type="checkbox" checked={mostrarUbicacion} onChange={(e) => setMostrarUbicacion(e.target.checked)} />
            Mostrar ubicación aproximada (±1 km)
          </label>
          {apiError && <p className="form-error">{apiError}</p>}
          <div className="origen-acciones">
            <Button type="submit" loading={guardando} loadingText="Emitiendo...">Emitir</Button>
            <Button variant="secondary" onClick={() => { setAbierto(false); setApiError(''); }}>Cancelar</Button>
          </div>
        </form>
      )}

      {loading && lotes.length === 0 && <p className="muted">Cargando lotes...</p>}
      {error && <p className="form-error">{error}</p>}

      {lotes.length > 0 && (
        <div className="origen-lotes">
          {lotes.map((l) => (
            <article key={l.id} className={`origen-lote${l.activo ? '' : ' origen-lote--baja'}`}>
              <Qr texto={enlaceOrigen(l.token)} />
              <div className="origen-lote__datos">
                <strong className="origen-codigo">{l.codigo}</strong>
                <span>
                  {l.toneladas !== null ? `${num.format(l.toneladas)} t` : 'Toda la cosecha'}
                  {l.destino ? ` · ${l.destino}` : ''}
                </span>
                <small className="muted">Emitido {formatFecha(l.creadoEn.slice(0, 10))} · {l.visitas === 1 ? '1 escaneo' : `${l.visitas} escaneos`}
                  {l.ultimaVisita ? ` · último ${formatFecha(l.ultimaVisita.slice(0, 10))}` : ''}</small>
                {!l.activo ? (
                  <span className="origen-sello origen-sello--baja">Dado de baja</span>
                ) : l.intacto ? (
                  <span className="origen-sello"><ShieldCheck size={14} aria-hidden /> Sin cambios desde que se emitió</span>
                ) : (
                  <span className="origen-sello origen-sello--alerta"><ShieldAlert size={14} aria-hidden /> Los datos cambiaron después de emitir</span>
                )}
                <div className="origen-lote__botones">
                  <a className="btn-link" href={`/o/${l.token}`} target="_blank" rel="noreferrer"><ExternalLink size={14} aria-hidden /> Ver página</a>
                  <button type="button" className="btn-link" onClick={() => copiar(l)}><Copy size={14} aria-hidden /> {copiado === l.id ? 'Copiado' : 'Copiar enlace'}</button>
                  <button type="button" className="btn-link" onClick={() => imprimirEtiqueta(l, titulo)}><Printer size={14} aria-hidden /> Etiqueta</button>
                  <button type="button" className={`btn-link${l.activo ? ' btn-link--danger' : ''}`} onClick={() => alternar(l)}>
                    {l.activo ? 'Dar de baja' : 'Reactivar'}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {agro.length > 0 && (
        <details className="origen-carencias" open={sinCarencia > 0}>
          <summary>
            Carencia de los agroquímicos usados
            {sinCarencia > 0 && <span className="origen-falta"> · {sinCarencia} sin cargar</span>}
          </summary>
          <p className="muted">Días mínimos entre la última aplicación y la cosecha; están en la etiqueta del producto. Se guardan para todas las campañas.</p>
          <div className="table-responsive">
            <table className="data-table">
              <thead><tr><th>Producto</th><th>Principio activo</th><th>Carencia</th><th /></tr></thead>
              <tbody>
                {agro.map((p) => <FilaCarencia key={p.insumoId} p={p} onGuardado={() => { productos.recargar(); recargar(); }} />)}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </div>
  );
}

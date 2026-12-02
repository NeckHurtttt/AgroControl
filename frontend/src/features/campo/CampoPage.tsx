import {
  AlertTriangle, Bug, Camera, Check, ChevronLeft, CloudOff, CloudUpload, CloudSun, Droplets, Leaf, ListChecks, LocateFixed,
  Mic, MicOff, NotebookPen, Package, Play, Plus, Minus, RefreshCw, Sprout, Wheat, Wifi, Wrench, X,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Link } from 'react-router';
import { sincronizarCola } from '../../api/apiClient';
import { useCarga } from '../../hooks/useCarga';
import { alCambiarConexion, estaSinConexion } from '../../shared/utils/cacheDatos';
import { alCambiarCola, EnCola, pendientes } from '../../shared/utils/colaEnvios';
import { iconoLabor } from '../../shared/utils/iconos';
import { hoyISO } from '../../utils/formato';
import { useAuth } from '../auth/context/useAuth';
import { bitacoraService } from '../bitacora/services/bitacoraService';
import { campanaService } from '../campanas/services/campanaService';
import { cultivoService } from '../cultivos/services/cultivoService';
import { incidenciaService } from '../incidencias/services/incidenciaService';
import type { GravedadIncidencia, TipoIncidencia } from '../incidencias/models/Incidencia';
import { categoria as categoriaInsumo, CATEGORIAS, type CategoriaInsumo } from '../insumos/models/Insumo';
import { insumoService } from '../insumos/services/insumoService';
import type { EstadoLabor, Labor } from '../labores/models/Labor';
import { laborService } from '../labores/services/laborService';
import { mapaService } from '../mapa/mapaService';
import { parcelaService } from '../parcelas/services/parcelaService';
import { predioService } from '../predios/services/predioService';
import { apiFetch } from '../../api/apiClient';
import { laboresDelDia, limpiarLocales, saludo, totalPorDosis, type LaborDelDia } from './campoLogica';
import './campo.css';

const NOMBRE_LABOR: Record<string, string> = {
  SIEMBRA: 'Siembra', FERTILIZACION: 'Fertilización', FUMIGACION: 'Fumigación', RIEGO: 'Riego',
  CONTROL_MALEZAS: 'Control de malezas', COSECHA: 'Cosecha', OTRA: 'Otra labor',
};
const nombreLabor = (t: string) => NOMBRE_LABOR[t] ?? t.replace(/_/g, ' ').toLowerCase();
const num = new Intl.NumberFormat('es-BO', { maximumFractionDigits: 2 });
const CLAVE_LOCALES = 'agrocontrol.campo.estados';

const TIPOS: { valor: TipoIncidencia; nombre: string; icono: typeof Bug }[] = [
  { valor: 'PLAGA', nombre: 'Plaga', icono: Bug },
  { valor: 'ENFERMEDAD', nombre: 'Enfermedad', icono: Leaf },
  { valor: 'MALEZA', nombre: 'Maleza', icono: Sprout },
  { valor: 'CLIMA', nombre: 'Clima', icono: CloudSun },
  { valor: 'MAQUINARIA', nombre: 'Máquina', icono: Wrench },
  { valor: 'RIEGO', nombre: 'Riego', icono: Droplets },
  { valor: 'OTRO', nombre: 'Otro', icono: AlertTriangle },
];

type Pestana = 'hoy' | 'reportar' | 'cosecha';
type Hoja = { tipo: 'insumo' | 'nota'; labor: LaborDelDia } | null;

const cargar = async (signal: AbortSignal) => {
  const [labores, parcelas, predios, campanas, cultivos, insumos] = await Promise.all([
    laborService.listar(signal), parcelaService.listar(signal), predioService.listar(signal),
    campanaService.listar(signal), cultivoService.listar(signal), insumoService.listar(signal),
  ]);
  return { labores, parcelas, predios, campanas, cultivos, insumos };
};
type Datos = Awaited<ReturnType<typeof cargar>>;
const VACIO: Datos = { labores: [], parcelas: [], predios: [], campanas: [], cultivos: [], insumos: [] };

function leerLocales(): Record<number, EstadoLabor> {
  try { return JSON.parse(localStorage.getItem(CLAVE_LOCALES) ?? '{}'); } catch { return {}; }
}

// ---------- Dictado por voz (Chrome/Android) ----------
type Reconocedor = { lang: string; interimResults: boolean; continuous: boolean; start: () => void; stop: () => void;
  onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: (() => void) | null };
const ClaseVoz = (window as unknown as { SpeechRecognition?: new () => Reconocedor; webkitSpeechRecognition?: new () => Reconocedor })
  .SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => Reconocedor }).webkitSpeechRecognition;

function BotonVoz({ alDictar }: { alDictar: (texto: string) => void }) {
  const [oyendo, setOyendo] = useState(false);
  const ref = useRef<Reconocedor | null>(null);
  if (!ClaseVoz) return null;
  const alternar = () => {
    if (oyendo) { ref.current?.stop(); return; }
    const r = new ClaseVoz();
    r.lang = 'es-BO';
    r.interimResults = false;
    r.continuous = false;
    r.onresult = (e) => alDictar(Array.from(e.results).map((x) => x[0].transcript).join(' '));
    r.onend = () => setOyendo(false);
    r.onerror = () => setOyendo(false);
    ref.current = r;
    setOyendo(true);
    r.start();
  };
  return (
    <button type="button" className={`campo-voz${oyendo ? ' campo-voz--on' : ''}`} onClick={alternar} aria-label={oyendo ? 'Dejar de dictar' : 'Dictar con la voz'}>
      {oyendo ? <MicOff size={22} aria-hidden /> : <Mic size={22} aria-hidden />}
      <span>{oyendo ? 'Escuchando…' : 'Dictar'}</span>
    </button>
  );
}

function ubicacion(): Promise<{ latitud: number; longitud: number } | null> {
  if (!('geolocation' in navigator)) return Promise.resolve(null);
  return new Promise((listo) => navigator.geolocation.getCurrentPosition(
    (p) => listo({ latitud: Number(p.coords.latitude.toFixed(6)), longitud: Number(p.coords.longitude.toFixed(6)) }),
    () => listo(null), { enableHighAccuracy: true, timeout: 8000, maximumAge: 60000 }));
}

function Aviso({ texto, tono, alCerrar }: { texto: string; tono: 'ok' | 'cola' | 'error'; alCerrar: () => void }) {
  useEffect(() => { const t = setTimeout(alCerrar, 3800); return () => clearTimeout(t); }, [texto, alCerrar]);
  return (
    <div className={`campo-toast campo-toast--${tono}`} role="status">
      {tono === 'ok' ? <Check size={20} aria-hidden /> : tono === 'cola' ? <CloudOff size={20} aria-hidden /> : <AlertTriangle size={20} aria-hidden />}
      {texto}
    </div>
  );
}

function HojaInferior({ titulo, alCerrar, children }: { titulo: string; alCerrar: () => void; children: ReactNode }) {
  useEffect(() => {
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') alCerrar(); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [alCerrar]);
  return (
    <div className="campo-velo" onClick={alCerrar}>
      <section className="campo-hoja" role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <header><h2>{titulo}</h2><button type="button" onClick={alCerrar} aria-label="Cerrar"><X size={22} aria-hidden /></button></header>
        {children}
      </section>
    </div>
  );
}

export default function CampoPage() {
  const { sesion, puede } = useAuth();
  const { datos, loading, error, recargar } = useCarga<Datos>(cargar, VACIO, undefined, 'campo');
  const sinConexion = useSyncExternalStore(alCambiarConexion, estaSinConexion);
  const cola = useSyncExternalStore(alCambiarCola, pendientes);
  const [enLinea, setEnLinea] = useState(() => navigator.onLine);
  const [pestana, setPestana] = useState<Pestana>('hoy');
  const [locales, setLocales] = useState<Record<number, EstadoLabor>>(leerLocales);
  const [hoja, setHoja] = useState<Hoja>(null);
  const [aviso, setAviso] = useState<{ texto: string; tono: 'ok' | 'cola' | 'error' } | null>(null);
  const [ocupado, setOcupado] = useState<number | null>(null);
  const hoy = hoyISO();

  useEffect(() => {
    const on = () => { setEnLinea(true); sincronizarCola().then(() => recargar()).catch(() => undefined); };
    const off = () => setEnLinea(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    sincronizarCola().catch(() => undefined);
    const reloj = window.setInterval(() => { if (pendientes().length > 0) sincronizarCola().catch(() => undefined); }, 30000);
    return () => { window.removeEventListener('online', on); window.removeEventListener('offline', off); window.clearInterval(reloj); };
  }, [recargar]);

  // Lo hecho sin señal se guarda en el celular hasta que el servidor lo confirma
  const vigentes = useMemo(() => (datos.labores.length === 0 ? locales : limpiarLocales(locales, datos.labores)), [locales, datos.labores]);
  useEffect(() => {
    try { localStorage.setItem(CLAVE_LOCALES, JSON.stringify(vigentes)); } catch { /* sin espacio */ }
  }, [vigentes]);
  const [ahora] = useState(() => new Date());

  const parcelaDe = (id: number) => datos.parcelas.find((p) => p.id === id);
  const predioDe = (id: number | undefined) => datos.predios.find((p) => p.id === id);
  const campanaDe = (id: number) => datos.campanas.find((c) => c.id === id);
  const cultivoDe = (id: number | undefined) => datos.cultivos.find((c) => c.id === id)?.nombre ?? '';
  const areaDe = (l: Labor) => campanaDe(l.campanaId)?.areaSembradaHa ?? parcelaDe(l.parcelaId)?.areaHa ?? null;

  const lista = useMemo(() => laboresDelDia(datos.labores, hoy, vigentes), [datos.labores, hoy, vigentes]);
  const hechas = datos.labores.filter((l) => (vigentes[l.id] ?? l.estado) === 'EJECUTADA' && (l.fechaEjecucion === hoy || vigentes[l.id] === 'EJECUTADA')).length;
  const atrasadas = lista.filter((l) => l.grupo === 'atrasada').length;
  const conectado = enLinea && !sinConexion;

  const resultado = (err: unknown, okTexto: string) => {
    if (err instanceof EnCola) setAviso({ texto: `${okTexto}. Se enviará cuando haya señal.`, tono: 'cola' });
    else if (err) setAviso({ texto: err instanceof Error ? err.message : 'No se pudo guardar', tono: 'error' });
    else setAviso({ texto: okTexto, tono: 'ok' });
  };

  const avanzar = async (l: LaborDelDia) => {
    const siguiente: EstadoLabor = l.estado === 'EN_CURSO' ? 'EJECUTADA' : 'EN_CURSO';
    setOcupado(l.id);
    try {
      if (siguiente === 'EN_CURSO') await laborService.iniciar(l.id);
      else await laborService.ejecutar(l.id, hoy);
      setLocales((p) => ({ ...p, [l.id]: siguiente }));
      resultado(null, siguiente === 'EN_CURSO' ? 'Labor empezada' : '¡Labor terminada!');
      recargar();
    } catch (err) {
      if (err instanceof EnCola) setLocales((p) => ({ ...p, [l.id]: siguiente }));
      resultado(err, siguiente === 'EN_CURSO' ? 'Labor empezada' : 'Labor terminada');
    } finally {
      setOcupado(null);
    }
  };

  const enviarAhora = () => { sincronizarCola().then((n) => { if (n > 0) { setAviso({ texto: `${n} carga(s) enviadas`, tono: 'ok' }); recargar(); } }).catch(() => undefined); };

  return (
    <div className="campo">
      <header className="campo-cabeza">
        <div className="campo-cabeza__fila">
          <Link to="/" className="campo-salir" aria-label="Volver a AgroControl completo"><ChevronLeft size={22} aria-hidden /></Link>
          <div className="campo-marca"><span>S</span> AgroControl <em>Campo</em></div>
          <button type="button" className={`campo-red${conectado ? '' : ' campo-red--off'}`} onClick={() => { enviarAhora(); recargar(); }}
            aria-label={conectado ? 'Con señal. Toque para actualizar' : 'Sin señal'}>
            {conectado ? <Wifi size={16} aria-hidden /> : <CloudOff size={16} aria-hidden />}
            {conectado ? 'En línea' : 'Sin señal'}
          </button>
        </div>
        <h1>{saludo(ahora.getHours())}, {sesion?.nombreCompleto.split(' ')[0]}</h1>
        <p className="campo-fecha">{ahora.toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
        <div className="campo-resumen">
          <div><strong>{lista.filter((l) => l.grupo !== 'proxima').length}</strong><span>por hacer</span></div>
          <div className={atrasadas ? 'campo-resumen--alerta' : ''}><strong>{atrasadas}</strong><span>atrasadas</span></div>
          <div><strong>{hechas}</strong><span>hechas hoy</span></div>
        </div>
        {cola.length > 0 && (
          <button type="button" className="campo-cola" onClick={enviarAhora}>
            <CloudUpload size={18} aria-hidden /> {cola.length === 1 ? '1 carga espera señal' : `${cola.length} cargas esperan señal`} · Enviar ahora
          </button>
        )}
      </header>

      <main className="campo-cuerpo">
        {loading && datos.labores.length === 0 && <p className="campo-vacio"><RefreshCw className="campo-gira" size={22} aria-hidden /> Cargando…</p>}
        {error && datos.labores.length === 0 && <p className="campo-vacio campo-vacio--error">{error}</p>}

        {pestana === 'hoy' && !loading && (
          lista.length === 0 ? (
            <div className="campo-vacio"><Check size={44} aria-hidden /><strong>Nada pendiente</strong><span>No hay labores para hoy ni los próximos 7 días.</span></div>
          ) : (
            <ul className="campo-lista">
              {lista.map((l) => {
                const Icono = iconoLabor(l.tipo);
                const parcela = parcelaDe(l.parcelaId);
                const campana = campanaDe(l.campanaId);
                const pendienteLocal = vigentes[l.id] !== undefined && cola.length > 0;
                return (
                  <li key={l.id} className={`campo-labor campo-labor--${l.grupo}`}>
                    <div className="campo-labor__cabeza">
                      <span className="campo-labor__icono"><Icono size={26} aria-hidden /></span>
                      <div>
                        <strong>{nombreLabor(l.tipo)}</strong>
                        <span>Parcela {parcela?.codigo ?? l.parcelaId} · {cultivoDe(campana?.cultivoId)}{predioDe(parcela?.predioId) ? ` · ${predioDe(parcela?.predioId)?.nombre}` : ''}</span>
                      </div>
                      <span className={`campo-chip campo-chip--${l.grupo}`}>
                        {l.grupo === 'en_curso' ? 'En curso' : l.grupo === 'atrasada' ? (l.diasAtraso === 1 ? 'Ayer' : `${l.diasAtraso} días tarde`) : l.grupo === 'hoy' ? 'Hoy' : new Date(`${l.fechaPlan}T12:00`).toLocaleDateString('es-BO', { weekday: 'short', day: 'numeric' })}
                      </span>
                    </div>
                    {pendienteLocal && <p className="campo-labor__cola"><CloudOff size={14} aria-hidden /> Guardado en el celular, falta enviar</p>}
                    {puede('labores.ejecutar') && (
                      <div className="campo-labor__acciones">
                        <button type="button" className={`campo-boton ${l.estado === 'EN_CURSO' ? 'campo-boton--terminar' : 'campo-boton--empezar'}`}
                          disabled={ocupado === l.id} onClick={() => avanzar(l)}>
                          {l.estado === 'EN_CURSO' ? <><Check size={22} aria-hidden /> Terminar</> : <><Play size={22} aria-hidden /> Empezar</>}
                        </button>
                        <button type="button" className="campo-boton campo-boton--suave" onClick={() => setHoja({ tipo: 'insumo', labor: l })}>
                          <Package size={20} aria-hidden /> Insumo
                        </button>
                        <button type="button" className="campo-boton campo-boton--suave" onClick={() => setHoja({ tipo: 'nota', labor: l })}>
                          <NotebookPen size={20} aria-hidden /> Nota
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )
        )}

        {pestana === 'reportar' && (
          <Reportar datos={datos} alTerminar={(err, t) => resultado(err, t)} />
        )}

        {pestana === 'cosecha' && (
          <Cosecha datos={datos} alTerminar={(err, t) => { resultado(err, t); if (!err) recargar(); }} />
        )}
      </main>

      <nav className="campo-nav" aria-label="Secciones de campo">
        <button type="button" className={pestana === 'hoy' ? 'activo' : ''} onClick={() => setPestana('hoy')}><ListChecks size={24} aria-hidden /> Hoy</button>
        {puede('incidencias.reportar') && (
          <button type="button" className={pestana === 'reportar' ? 'activo' : ''} onClick={() => setPestana('reportar')}><Bug size={24} aria-hidden /> Reportar</button>
        )}
        {puede('cosechas.registrar') && (
          <button type="button" className={pestana === 'cosecha' ? 'activo' : ''} onClick={() => setPestana('cosecha')}><Wheat size={24} aria-hidden /> Cosecha</button>
        )}
      </nav>

      {hoja?.tipo === 'insumo' && (
        <HojaInsumo labor={hoja.labor} insumos={datos.insumos} areaHa={areaDe(hoja.labor)}
          alCerrar={() => setHoja(null)} alTerminar={(err, t) => { setHoja(null); resultado(err, t); }} />
      )}
      {hoja?.tipo === 'nota' && (
        <HojaNota labor={hoja.labor} alCerrar={() => setHoja(null)} alTerminar={(err, t) => { setHoja(null); resultado(err, t); }} />
      )}
      {aviso && <Aviso {...aviso} alCerrar={() => setAviso(null)} />}
    </div>
  );
}

// ---------- Insumo usado en una labor ----------
function HojaInsumo({ labor, insumos, areaHa, alCerrar, alTerminar }: {
  labor: LaborDelDia; insumos: Datos['insumos']; areaHa: number | null; alCerrar: () => void; alTerminar: (err: unknown, texto: string) => void;
}) {
  const [cat, setCat] = useState<CategoriaInsumo | 'TODO'>(labor.tipo === 'SIEMBRA' ? 'SEMILLA' : labor.tipo === 'FERTILIZACION' ? 'FERTILIZANTE' : labor.tipo === 'FUMIGACION' || labor.tipo === 'CONTROL_MALEZAS' ? 'AGROQUIMICO' : 'TODO');
  const [insumoId, setInsumoId] = useState<number | null>(null);
  const [modo, setModo] = useState<'total' | 'ha'>('total');
  const [valor, setValor] = useState('');
  const [enviando, setEnviando] = useState(false);
  const clave = useRef(crypto.randomUUID());
  const visibles = insumos.filter((i) => cat === 'TODO' || i.categoria === cat);
  const elegido = insumos.find((i) => i.id === insumoId);
  const n = Number(valor.replace(',', '.'));
  const total = modo === 'ha' ? totalPorDosis(n, areaHa) : n > 0 ? n : null;
  const paso = 1;
  const cambiar = (d: number) => setValor((v) => String(Math.max(0, Math.round(((Number(v.replace(',', '.')) || 0) + d) * 100) / 100)));

  const guardar = async () => {
    if (!elegido || !total) return;
    setEnviando(true);
    try {
      await laborService.registrarConsumo(labor.id, { insumoId: elegido.id, cantidad: total }, clave.current);
      alTerminar(null, `${num.format(total)} ${elegido.unidadMedida} de ${elegido.nombre} anotados`);
    } catch (err) {
      alTerminar(err, `${num.format(total)} ${elegido.unidadMedida} de ${elegido.nombre} anotados`);
    }
  };

  return (
    <HojaInferior titulo={`Insumo · ${nombreLabor(labor.tipo)}`} alCerrar={alCerrar}>
      {!elegido ? (
        <>
          <div className="campo-chips" role="tablist">
            <button type="button" className={cat === 'TODO' ? 'activo' : ''} onClick={() => setCat('TODO')}>Todo</button>
            {CATEGORIAS.filter((c) => insumos.some((i) => i.categoria === c.valor)).map((c) => (
              <button type="button" key={c.valor} className={cat === c.valor ? 'activo' : ''} onClick={() => setCat(c.valor)}>{c.nombre}</button>
            ))}
          </div>
          <ul className="campo-insumos">
            {visibles.map((i) => {
              const Icono = categoriaInsumo(i.categoria).icono;
              return (
                <li key={i.id}>
                  <button type="button" onClick={() => setInsumoId(i.id)}>
                    <Icono size={22} aria-hidden />
                    <span><strong>{i.nombre}</strong><small>Quedan {num.format(i.stockActual)} {i.unidadMedida}{i.porAgotarse ? ' · por agotarse' : ''}</small></span>
                  </button>
                </li>
              );
            })}
            {visibles.length === 0 && <li className="campo-vacio">No hay insumos de esta clase.</li>}
          </ul>
        </>
      ) : (
        <div className="campo-cantidad">
          <button type="button" className="campo-volver" onClick={() => setInsumoId(null)}><ChevronLeft size={18} aria-hidden /> {elegido.nombre}</button>
          {areaHa && (
            <div className="campo-segmento">
              <button type="button" className={modo === 'total' ? 'activo' : ''} onClick={() => setModo('total')}>Total usado</button>
              <button type="button" className={modo === 'ha' ? 'activo' : ''} onClick={() => setModo('ha')}>Por hectárea</button>
            </div>
          )}
          <div className="campo-numero">
            <button type="button" onClick={() => cambiar(-paso)} aria-label="Menos"><Minus size={26} aria-hidden /></button>
            <label>
              <input inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} placeholder="0" aria-label="Cantidad" autoFocus />
              <span>{elegido.unidadMedida}{modo === 'ha' ? '/ha' : ''}</span>
            </label>
            <button type="button" onClick={() => cambiar(paso)} aria-label="Más"><Plus size={26} aria-hidden /></button>
          </div>
          {modo === 'ha' && areaHa && (
            <p className="campo-calculo">{total ? <>× {num.format(areaHa)} ha = <strong>{num.format(total)} {elegido.unidadMedida}</strong></> : `Parcela de ${num.format(areaHa)} ha`}</p>
          )}
          {total !== null && total > elegido.stockActual && <p className="campo-alerta">El almacén registra solo {num.format(elegido.stockActual)} {elegido.unidadMedida}.</p>}
          <button type="button" className="campo-boton campo-boton--grande" disabled={!total || enviando} onClick={guardar}>
            <Check size={22} aria-hidden /> Guardar {total ? `${num.format(total)} ${elegido.unidadMedida}` : ''}
          </button>
        </div>
      )}
    </HojaInferior>
  );
}

// ---------- Nota de bitácora ----------
function HojaNota({ labor, alCerrar, alTerminar }: { labor: LaborDelDia; alCerrar: () => void; alTerminar: (err: unknown, texto: string) => void }) {
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const guardar = async () => {
    setEnviando(true);
    try { await bitacoraService.registrar(labor.id, texto.trim()); alTerminar(null, 'Nota guardada'); }
    catch (err) { alTerminar(err, 'Nota guardada'); }
  };
  return (
    <HojaInferior titulo={`Nota · ${nombreLabor(labor.tipo)}`} alCerrar={alCerrar}>
      <textarea className="campo-texto" value={texto} onChange={(e) => setTexto(e.target.value)} rows={5} maxLength={1000}
        placeholder="Qué pasó en el lote: avance, clima, problemas…" autoFocus />
      <div className="campo-fila">
        <BotonVoz alDictar={(t) => setTexto((v) => (v ? `${v} ${t}` : t))} />
        <button type="button" className="campo-boton campo-boton--grande" disabled={!texto.trim() || enviando} onClick={guardar}><Check size={22} aria-hidden /> Guardar nota</button>
      </div>
    </HojaInferior>
  );
}

// ---------- Reportar problema ----------
function Reportar({ datos, alTerminar }: { datos: Datos; alTerminar: (err: unknown, texto: string) => void }) {
  const activas = datos.campanas.filter((c) => c.estado === 'EN_CURSO' || c.estado === 'PLANIFICADA');
  const parcelasActivas = datos.parcelas.filter((p) => activas.some((c) => c.parcelaId === p.id) || datos.parcelas.length <= 6);
  const [tipo, setTipo] = useState<TipoIncidencia | null>(null);
  const [gravedad, setGravedad] = useState<GravedadIncidencia>('MEDIA');
  const [parcelaId, setParcelaId] = useState<number | null>(parcelasActivas.length === 1 ? parcelasActivas[0].id : null);
  const [texto, setTexto] = useState('');
  const [foto, setFoto] = useState<File | null>(null);
  const [gps, setGps] = useState<{ latitud: number; longitud: number } | null | 'buscando'>(null);
  const [enviando, setEnviando] = useState(false);

  const vista = useMemo(() => (foto ? URL.createObjectURL(foto) : ''), [foto]);
  useEffect(() => () => { if (vista) URL.revokeObjectURL(vista); }, [vista]);
  const pedirGps = () => { setGps('buscando'); ubicacion().then(setGps); };
  const elegirTipo = (t: TipoIncidencia) => { setTipo(t); if (gps === null) pedirGps(); };

  const campana = activas.find((c) => c.parcelaId === parcelaId && c.estado === 'EN_CURSO') ?? activas.find((c) => c.parcelaId === parcelaId);
  const listo = tipo && parcelaId && texto.trim().length >= 3;

  const enviar = async () => {
    if (!tipo || !parcelaId) return;
    setEnviando(true);
    const punto = gps && gps !== 'buscando' ? gps : null;
    const descripcion = punto ? `${texto.trim()} (GPS ${punto.latitud}, ${punto.longitud})` : texto.trim();
    try {
      const inc = await incidenciaService.registrar({ parcelaId, campanaId: campana?.id ?? null, laborId: null, descripcion, tipo, gravedad });
      if (foto) {
        try {
          const f = await incidenciaService.agregarFoto(inc.id, foto);
          if (punto) await mapaService.ubicarFoto(inc.id, f.id, punto.latitud, punto.longitud).catch(() => undefined);
        } catch { /* la incidencia ya quedó; la foto se puede subir desde la web */ }
      }
      alTerminar(null, 'Problema reportado al jefe de campo');
      setTipo(null); setTexto(''); setFoto(null); setGravedad('MEDIA');
    } catch (err) {
      alTerminar(err, foto ? 'Reporte guardado (la foto se sube desde la web cuando haya señal)' : 'Problema reportado');
      if (err instanceof EnCola) { setTipo(null); setTexto(''); setFoto(null); }
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="campo-form">
      <h2>¿Qué encontró?</h2>
      <div className="campo-tipos">
        {TIPOS.map((t) => {
          const Icono = t.icono;
          return (
            <button type="button" key={t.valor} className={tipo === t.valor ? 'activo' : ''} onClick={() => elegirTipo(t.valor)} aria-pressed={tipo === t.valor}>
              <Icono size={28} aria-hidden /> {t.nombre}
            </button>
          );
        })}
      </div>
      {tipo && (
        <>
          <h3>¿Qué tan grave?</h3>
          <div className="campo-segmento campo-segmento--gravedad">
            {(['BAJA', 'MEDIA', 'ALTA'] as GravedadIncidencia[]).map((g) => (
              <button type="button" key={g} className={`${gravedad === g ? 'activo' : ''} g-${g.toLowerCase()}`} onClick={() => setGravedad(g)}>
                {g === 'BAJA' ? 'Leve' : g === 'MEDIA' ? 'Media' : 'Urgente'}
              </button>
            ))}
          </div>
          <h3>¿En qué parcela?</h3>
          <div className="campo-chips campo-chips--envuelve">
            {parcelasActivas.map((p) => (
              <button type="button" key={p.id} className={parcelaId === p.id ? 'activo' : ''} onClick={() => setParcelaId(p.id)}>
                {p.codigo}<small>{datos.predios.find((x) => x.id === p.predioId)?.nombre}</small>
              </button>
            ))}
          </div>
          <h3>Cuéntelo</h3>
          <textarea className="campo-texto" rows={4} maxLength={900} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ej. Oruga en la cabecera norte, como 20 por metro" />
          <div className="campo-fila">
            <BotonVoz alDictar={(t) => setTexto((v) => (v ? `${v} ${t}` : t))} />
            <label className="campo-foto">
              <Camera size={22} aria-hidden /> {foto ? 'Cambiar foto' : 'Foto'}
              <input type="file" accept="image/*" capture="environment" onChange={(e) => setFoto(e.target.files?.[0] ?? null)} />
            </label>
          </div>
          {vista && <img className="campo-vista" src={vista} alt="Foto del problema" />}
          <p className="campo-gps">
            <LocateFixed size={16} aria-hidden />
            {gps === 'buscando' ? 'Buscando ubicación…' : gps ? `Ubicación ${gps.latitud.toFixed(4)}, ${gps.longitud.toFixed(4)}` : <>Sin ubicación · <button type="button" className="btn-link" onClick={pedirGps}>Reintentar</button></>}
          </p>
          <button type="button" className="campo-boton campo-boton--grande campo-boton--alerta" disabled={!listo || enviando} onClick={enviar}>
            <AlertTriangle size={22} aria-hidden /> Enviar reporte
          </button>
        </>
      )}
    </div>
  );
}

// ---------- Carga de cosecha ----------
function Cosecha({ datos, alTerminar }: { datos: Datos; alTerminar: (err: unknown, texto: string) => void }) {
  const enCurso = datos.campanas.filter((c) => c.estado === 'EN_CURSO');
  const [campanaId, setCampanaId] = useState<number | null>(enCurso.length === 1 ? enCurso[0].id : null);
  const [cantidad, setCantidad] = useState('');
  const [unidad, setUnidad] = useState<'t' | 'kg' | 'qq'>('t');
  const [humedad, setHumedad] = useState('');
  const [boleta, setBoleta] = useState('');
  const [enviando, setEnviando] = useState(false);
  const clave = useRef(crypto.randomUUID());
  const n = Number(cantidad.replace(',', '.'));
  const h = humedad.trim() === '' ? null : Number(humedad.replace(',', '.'));

  const guardar = async () => {
    if (!campanaId || !(n > 0)) return;
    setEnviando(true);
    const texto = `Carga de ${num.format(n)} ${unidad} registrada`;
    try {
      await apiFetch('/cosechas', {
        method: 'POST', sinSenal: 'Carga de cosecha', headers: { 'Idempotency-Key': clave.current },
        body: JSON.stringify({ campanaId, cantidad: n, unidadMedida: unidad, fecha: hoyISO(), humedadPct: h, impurezasPct: null, numeroBoleta: boleta.trim() || null }),
      });
      alTerminar(null, texto);
    } catch (err) {
      alTerminar(err, texto);
      if (!(err instanceof EnCola)) { setEnviando(false); return; }
    }
    clave.current = crypto.randomUUID();
    setCantidad(''); setHumedad(''); setBoleta(''); setEnviando(false);
  };

  if (enCurso.length === 0) {
    return <div className="campo-vacio"><Wheat size={44} aria-hidden /><strong>No hay campañas en curso</strong><span>La cosecha se carga en campañas iniciadas.</span></div>;
  }
  return (
    <div className="campo-form">
      <h2>Carga de cosecha</h2>
      <h3>Campaña</h3>
      <div className="campo-chips campo-chips--envuelve">
        {enCurso.map((c) => {
          const p = datos.parcelas.find((x) => x.id === c.parcelaId);
          return (
            <button type="button" key={c.id} className={campanaId === c.id ? 'activo' : ''} onClick={() => setCampanaId(c.id)}>
              {datos.cultivos.find((x) => x.id === c.cultivoId)?.nombre}<small>Parcela {p?.codigo}</small>
            </button>
          );
        })}
      </div>
      <h3>Cantidad</h3>
      <div className="campo-numero">
        <label>
          <input inputMode="decimal" value={cantidad} onChange={(e) => setCantidad(e.target.value)} placeholder="0" aria-label="Cantidad cosechada" />
        </label>
      </div>
      <div className="campo-segmento">
        {(['t', 'kg', 'qq'] as const).map((u) => (
          <button type="button" key={u} className={unidad === u ? 'activo' : ''} onClick={() => setUnidad(u)}>{u === 't' ? 'Toneladas' : u === 'kg' ? 'Kilos' : 'Quintales'}</button>
        ))}
      </div>
      <div className="campo-dos">
        <label>Humedad %<input inputMode="decimal" value={humedad} onChange={(e) => setHumedad(e.target.value)} placeholder="13" /></label>
        <label>Boleta<input value={boleta} maxLength={30} onChange={(e) => setBoleta(e.target.value)} placeholder="Nº" /></label>
      </div>
      <button type="button" className="campo-boton campo-boton--grande" disabled={!campanaId || !(n > 0) || enviando} onClick={guardar}>
        <Wheat size={22} aria-hidden /> Registrar carga
      </button>
    </div>
  );
}

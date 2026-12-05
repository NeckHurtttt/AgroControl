import type { KeyboardEvent, ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '../../features/auth/context/useAuth';
import type { Seccion } from '../../features/auth/permisos';
import type { Campana } from '../../features/campanas/models/Campana';
import type { Cultivo } from '../../features/cultivos/models/Cultivo';
import type { Parcela } from '../../features/parcelas/models/Parcela';
import { estadoDe, NOMBRE, type Estado } from './estadoParcela';

// Los lotes del dibujo toman el color real de las primeras parcelas.
const RELLENO: Record<Estado, string> = { creciendo: 'url(#f-surco)', planificada: 'url(#f-arado)', atrasada: 'url(#f-atraso)', cosechada: 'url(#f-trigo)', libre: 'url(#f-libre)' };
const LOTES = [
  '40,300 230,268 262,420 62,462',
  '250,262 420,238 442,384 276,418',
  '72,484 270,440 302,598 92,608',
  '290,436 450,404 478,560 318,594',
];

function Lugar({ abrir, nombre, children }: { abrir: (() => void) | null; nombre: string; children: ReactNode }) {
  if (!abrir) return <g className="finca__lugar--cerrado" aria-hidden>{children}</g>;
  return (
    <g className="finca__lugar" role="link" tabIndex={0} aria-label={nombre} onClick={abrir}
      onKeyDown={(e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } }}>
      <title>{nombre}</title>
      {children}
    </g>
  );
}

function Cartel({ x, y, ancho, texto }: { x: number; y: number; ancho: number; texto: string }) {
  return <g className="finca__cartel"><rect x={x - ancho / 2} y={y - 20} width={ancho} height={30} rx={8} /><text x={x} y={y}>{texto}</text></g>;
}

interface Props {
  parcelas: Parcela[]; campanas: Campana[]; cultivos: Cultivo[]; hoy: string;
  incidenciasAbiertas: number; temperatura: string | null;
}

// Inicio como dibujo de la estancia: cada lugar lleva a su sección (lotes, galpón, silo, taller, oficina, clima).
export default function FincaInicio({ parcelas, campanas, cultivos, hoy, incidenciasAbiertas, temperatura }: Props) {
  const { puedeVer } = useAuth();
  const ir = useNavigate();
  const a = (seccion: Seccion, ruta: string) => (puedeVer(seccion) ? () => ir(ruta) : null);

  const lotes = LOTES.map((puntos, i) => {
    const p = parcelas[i];
    if (!p) return { puntos, estado: 'libre' as Estado, texto: '' };
    const { estado, campana } = estadoDe(campanas.filter((c) => c.parcelaId === p.id), hoy);
    const cultivo = cultivos.find((c) => c.id === campana?.cultivoId)?.nombre;
    return { puntos, estado, texto: `${p.codigo} · ${cultivo ?? NOMBRE[estado]}` };
  });

  return (
    <section className="finca" aria-label="Su estancia: toque un lugar para entrar">
      <svg viewBox="0 0 900 620" preserveAspectRatio="xMidYMid slice">
        <defs>
          {([['f-surco', '#5e9a3c', '#4c8130'], ['f-arado', '#a88d5c', '#937a4c'], ['f-trigo', '#d0a43c', '#b98f2c'], ['f-atraso', '#b5523a', '#9b4330'], ['f-libre', '#8a7558', '#7a6648']] as const).map(([id, a, b]) => (
            <pattern key={id} id={id} width="16" height="16" patternUnits="userSpaceOnUse" patternTransform="rotate(-20)">
              <rect width="16" height="16" fill={a} /><rect width="16" height="3" fill={b} />
            </pattern>
          ))}
        </defs>
        <rect width="900" height="620" className="finca__pasto" />
        <rect width="900" height="150" className="finca__cielo" />
        <circle cx="830" cy="62" r="30" className="finca__sol" />
        <path d="M0 150 C 200 120, 400 160, 600 135 S 850 130, 900 140 L900 172 L0 172Z" className="finca__loma" />
        <path d="M120 620 C 260 450, 380 330, 520 170" className="finca__camino" />

        <Lugar abrir={a('parcelas', '/parcelas')} nombre="Lotes: ver parcelas">
          {lotes.map((l, i) => (
            <g key={i}>
              <polygon points={l.puntos} fill={RELLENO[l.estado]} className="finca__lote" />
              {l.texto && <text className="finca__lote-texto" x={Number(l.puntos.split(/[ ,]/)[0]) + 22} y={Number(l.puntos.split(/[ ,]/)[1]) + 34}>{l.texto}</text>}
            </g>
          ))}
          <Cartel x={250} y={250} ancho={150} texto="🌾 Lotes" />
        </Lugar>

        <Lugar abrir={a('labores', '/labores')} nombre="Labores del día">
          <text x="440" y="520" fontSize="46">🚜</text>
          <Cartel x={470} y={560} ancho={120} texto="Labores" />
        </Lugar>

        <Lugar abrir={a('insumos', '/insumos')} nombre="Galpón: insumos">
          <rect x="560" y="210" width="160" height="96" fill="#b5523a" />
          <polygon points="550,210 640,160 730,210" fill="#7d3a28" />
          <rect x="620" y="250" width="40" height="56" fill="#5a2a1e" />
          <Cartel x={640} y={334} ancho={170} texto="🏚️ Galpón · Insumos" />
        </Lugar>

        <Lugar abrir={a('cosechas', '/cosechas')} nombre="Silo: cosechas">
          <rect x="738" y="186" width="44" height="120" rx="6" fill="#c9c3b5" />
          <path d="M738 192 Q760 160 782 192Z" fill="#a39d90" />
          <Cartel x={760} y={334} ancho={100} texto="Cosechas" />
        </Lugar>

        <Lugar abrir={a('maquinaria', '/maquinaria')} nombre="Taller: maquinaria">
          <rect x="580" y="410" width="130" height="72" fill="#7d6a52" />
          <polygon points="572,410 645,382 718,410" fill="#5e4f3c" />
          <text x="720" y="470" fontSize="40">🔧</text>
          <Cartel x={655} y={510} ancho={190} texto="Taller · Maquinaria" />
        </Lugar>

        <Lugar abrir={a('finanzas', '/finanzas')} nombre="Oficina: costos y finanzas">
          <rect x="790" y="420" width="90" height="66" fill="#f1e4c6" />
          <polygon points="780,420 835,382 890,420" fill="#3f7d3a" />
          <rect x="824" y="448" width="22" height="38" fill="#7d6a52" />
          <Cartel x={835} y={514} ancho={120} texto="🏠 Oficina" />
        </Lugar>

        <Lugar abrir={a('clima', '/clima')} nombre="Clima">
          <text x="640" y="92" fontSize="46">⛅</text>
          <Cartel x={700} y={124} ancho={150} texto={temperatura ? `${temperatura} · Clima` : 'Clima'} />
        </Lugar>

        <Lugar abrir={a('mapa', '/mapa')} nombre="Mapa satelital">
          <Cartel x={110} y={205} ancho={170} texto="🗺️ Ver mapa real" />
        </Lugar>

        {incidenciasAbiertas > 0 && (
          <Lugar abrir={a('incidencias', '/incidencias')} nombre={`${incidenciasAbiertas} incidencias abiertas`}>
            <circle cx="360" cy="318" r="18" fill="#b91c1c" className="finca__alerta" />
            <text x="360" y="325" textAnchor="middle" fill="#fff" fontSize="17" fontWeight="800">{incidenciasAbiertas}</text>
          </Lugar>
        )}
      </svg>
      <p className="finca__ayuda">Toque un lugar de la estancia para entrar.</p>
    </section>
  );
}

import { Compass, X } from 'lucide-react';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useAuth } from '../../features/auth/context/useAuth';
import { GRUPOS, nombreDe } from '../../shared/navegacion/secciones';
import { ICONO_SECCION } from '../../shared/utils/iconos';
import { useSecciones } from './useSecciones';

// Rueda de secciones: se gira con la rueda del mouse, arrastrando con el dedo o con las flechas.
// La sección de arriba queda elegida y se explica en el centro; un toque (o Enter) entra.
export default function RuedaNavegacion({ abierta, onCerrar }: { abierta: boolean; onCerrar: () => void }) {
  const items = useSecciones();
  const { sesion } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const paso = 360 / Math.max(items.length, 1);
  const actualIdx = Math.max(0, items.findIndex((i) => (i.ruta === '/' ? pathname === '/' : pathname.startsWith(i.ruta))));
  const [giro, setGiro] = useState(-actualIdx * paso);
  const arrastre = useRef<{ angulo: number; giro: number; movio: boolean } | null>(null);
  const rueda = useRef<HTMLDivElement>(null);

  // Índice que está arriba (a las 12)
  const arriba = ((Math.round(-giro / paso) % items.length) + items.length) % items.length;
  const [resaltado, setResaltado] = useState<number | null>(null);
  const elegido = resaltado ?? arriba;
  const item = items[elegido];

  const ir = (i: number) => { navigate(items[i].ruta); onCerrar(); };
  const girarA = (i: number) => {
    // Gira por el camino más corto hasta dejar i arriba
    const objetivo = -i * paso;
    const vueltas = Math.round((giro - objetivo) / 360);
    setGiro(objetivo + vueltas * 360);
  };

  useEffect(() => {
    if (!abierta) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar();
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); setResaltado(null); setGiro((g) => g - paso); }
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); setResaltado(null); setGiro((g) => g + paso); }
      else if (e.key === 'Enter') { e.preventDefault(); ir(elegido); }
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  });

  if (!abierta || items.length === 0) return null;

  const anguloDe = (x: number, y: number) => {
    const r = rueda.current!.getBoundingClientRect();
    return (Math.atan2(y - (r.top + r.height / 2), x - (r.left + r.width / 2)) * 180) / Math.PI;
  };

  // Fondo: un arco de color por cada grupo
  const arcos = items.map((it, i) => `${GRUPOS[it.grupo].claro} ${i * paso - paso / 2}deg ${i * paso + paso / 2}deg`).join(', ');

  return (
    <div className="rueda-capa" role="dialog" aria-modal="true" aria-label="Navegación en rueda" onClick={onCerrar}>
      <p className="rueda-ayuda">Gire la rueda (arrastre, rueda del mouse o flechas) · toque una sección para entrar</p>
      <div
        ref={rueda}
        className="rueda"
        onClick={(e) => e.stopPropagation()}
        onWheel={(e) => { setResaltado(null); setGiro((g) => g - Math.sign(e.deltaY) * paso); }}
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('.rueda__centro')) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          arrastre.current = { angulo: anguloDe(e.clientX, e.clientY), giro, movio: false };
        }}
        onPointerMove={(e) => {
          if (!arrastre.current) return;
          const delta = anguloDe(e.clientX, e.clientY) - arrastre.current.angulo;
          if (Math.abs(delta) > 3) arrastre.current.movio = true;
          setGiro(arrastre.current.giro + delta);
        }}
        onPointerUp={() => {
          if (arrastre.current?.movio) setGiro((g) => Math.round(g / paso) * paso); // encaja en una sección
          setTimeout(() => { arrastre.current = null; }, 0);
        }}
      >
        <div className="rueda__disco" style={{ transform: `rotate(${giro}deg)`, background: `conic-gradient(from ${-paso / 2}deg, ${arcos})` } as CSSProperties}>
          {items.map((it, i) => {
            const Icono = ICONO_SECCION[it.seccion];
            const g = GRUPOS[it.grupo];
            return (
              <button
                key={it.seccion}
                type="button"
                className={`rueda__item${i === arriba ? ' rueda__item--elegido' : ''}${i === resaltado ? ' rueda__item--resaltado' : ''}`}
                style={{ '--angulo': `${i * paso}deg`, '--contra': `${-(i * paso) - giro}deg`, '--color': g.color } as CSSProperties}
                aria-label={`${nombreDe(it, sesion?.rol)}: ${it.descripcion}`}
                onClick={() => { if (!arrastre.current?.movio) ir(i); }}
                onFocus={() => { setResaltado(null); girarA(i); }}
                onMouseEnter={() => setResaltado(i)}
                onMouseLeave={() => setResaltado(null)}
              >
                <span className="rueda__burbuja"><Icono size={22} aria-hidden /></span>
                <span className="rueda__nombre">{nombreDe(it, sesion?.rol)}</span>
              </button>
            );
          })}
        </div>
        <button type="button" className="rueda__centro" onClick={() => ir(elegido)} style={{ '--color': GRUPOS[item.grupo].color } as CSSProperties}>
          <small>{GRUPOS[item.grupo].nombre}</small>
          <strong>{nombreDe(item, sesion?.rol)}</strong>
          <span>{item.descripcion}</span>
          <em>Entrar →</em>
        </button>
        <span className="rueda__marca" aria-hidden />
      </div>
      <button type="button" className="rueda-cerrar" onClick={onCerrar} aria-label="Cerrar"><X size={22} /></button>
    </div>
  );
}

export function BotonRueda({ onAbrir }: { onAbrir: () => void }) {
  return (
    <button type="button" className="boton-rueda" onClick={onAbrir} aria-label="Abrir la rueda de secciones" title="Secciones (rueda)">
      <Compass size={26} aria-hidden />
    </button>
  );
}

import { BadgeDollarSign, CalendarCheck, CloudSun, MapPinned, Smartphone, Tractor, WifiOff, Warehouse, ShieldCheck, ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useCarga } from '../../hooks/useCarga';
import { useAuth } from '../auth/context/useAuth';
import { authService } from '../auth/services/authService';
import PaisajeHero from '../../pages/inicio/PaisajeHero';
import './venta.css';

// Página pública: lo primero que ve un productor que recibe el enlace.
// Los precios son una propuesta: se cambian aquí y en /operador se activa el plan cuando pagan.
const PLANES = [
  { id: 'BASICO', nombre: 'Básico', precio: 'Bs 150', periodo: '/mes', para: 'Una estancia, hasta 3 personas',
    incluye: ['Campañas, labores y cosechas', 'Insumos y almacén', 'Costo por hectárea y margen', 'Funciona sin señal'] },
  { id: 'PRO', nombre: 'Pro', precio: 'Bs 350', periodo: '/mes', para: 'Varias estancias, personal sin límite', destacado: true,
    incluye: ['Todo lo del Básico', 'Maquinaria, diésel y jornales', 'Mapa satelital y clima', 'Finanzas en Bs y USD', 'Asistente que responde sobre sus números'] },
  { id: 'COOPERATIVA', nombre: 'Cooperativa', precio: 'A convenir', periodo: '', para: 'Asociaciones y gremios',
    incluye: ['Una cuenta por socio', 'Plagas por zona sin decir de quién', 'Capacitación en persona', 'Soporte por WhatsApp'] },
];

const BENEFICIOS = [
  { icono: BadgeDollarSign, titulo: 'Sepa si la campaña deja plata', texto: 'Cada compra, jornal y litro de diésel suma al costo por hectárea. Ve el margen antes de vender.' },
  { icono: CalendarCheck, titulo: 'Ninguna labor se olvida', texto: 'Siembra, fumigación y cosecha con fecha. El que se atrasa aparece arriba en rojo.' },
  { icono: WifiOff, titulo: 'Anota aunque no haya señal', texto: 'El operario carga en el lote; se envía solo cuando vuelve la conexión.' },
  { icono: Warehouse, titulo: 'El almacén cuadra', texto: 'Stock por almacén, lotes que vencen y recetas por hectárea que descuentan solas.' },
  { icono: Tractor, titulo: 'Máquinas bajo control', texto: 'Horómetro, consumo de diésel y aviso antes del mantenimiento.' },
  { icono: CloudSun, titulo: 'Clima de su lote', texto: 'Lluvia, viento y ventanas buenas para fumigar con datos de la NASA.' },
];

const PASOS = [
  { titulo: 'Cree su cuenta', texto: 'Dos minutos, sin tarjeta. Ya trae cultivos e insumos de Santa Cruz.' },
  { titulo: 'Dibuje sus lotes', texto: 'Sobre el mapa satelital o importe el KML o el Excel que ya tiene.' },
  { titulo: 'Invite a su gente', texto: 'Cada uno ve lo suyo: el operario sus labores, el contador las cuentas.' },
];

const PREGUNTAS = [
  { p: '¿Mis datos los ve otra estancia?', r: 'No. Cada empresa está separada dentro de la base de datos y lo comprobamos con pruebas automáticas.' },
  { p: '¿Sirve en el celular?', r: 'Sí. Se instala desde el navegador como una app y trabaja sin señal.' },
  { p: '¿Qué pasa al terminar los 30 días?', r: 'Elige un plan y paga por QR o transferencia. Si no sigue, puede descargar todo en Excel.' },
  { p: '¿Tengo que cargar todo de cero?', r: 'No. Puede importar sus planillas de Excel y lotes en KML.' },
];

export default function VentaPage() {
  const { sesion, actualizarSesion } = useAuth();
  const navigate = useNavigate();
  const { datos: hayDemo } = useCarga(authService.hayVisita, false);
  const [entrando, setEntrando] = useState(false);
  if (sesion) return <Navigate to="/" replace />;

  // La estancia de ejemplo entra como supervisor: mira casi todo y solo puede reportar incidencias y notas.
  // El servidor decide qué cuenta es (AGROCONTROL_VISITA_EMAIL); sin ella no aparece el botón.
  const verDemo = async () => {
    setEntrando(true);
    try {
      actualizarSesion(await authService.visita());
      navigate('/', { replace: true });
    } catch {
      navigate('/login');
    } finally {
      setEntrando(false);
    }
  };

  return (
    <div className="venta">
      <header className="venta__barra">
        <span className="venta__marca"><span className="sidebar__brand-mark">S</span> AgroControl</span>
        <nav>
          <a href="#precios">Precios</a>
          <Link to="/login">Ingresar</Link>
          <Link to="/registro" className="venta__boton venta__boton--chico">Pruébelo gratis</Link>
        </nav>
      </header>

      <section className="venta__hero">
        <PaisajeHero noche={false} />
        <div className="venta__hero-texto">
          <p className="eyebrow">Hecho en Santa Cruz para el campo boliviano</p>
          <h1>Su campo, en orden.<br />Y sus números, claros.</h1>
          <p>Campañas, labores, almacén, maquinaria y plata de su estancia en un solo lugar. Desde la oficina o desde el lote, con o sin señal.</p>
          <div className="venta__acciones">
            <Link to="/registro" className="venta__boton">Pruébelo gratis 30 días <ArrowRight size={18} aria-hidden /></Link>
            {hayDemo && (
              <button type="button" className="venta__boton venta__boton--claro" onClick={verDemo} disabled={entrando}>
                {entrando ? 'Entrando...' : 'Ver una estancia de ejemplo'}
              </button>
            )}
          </div>
          <small className="muted">Sin tarjeta · Se cancela cuando quiera</small>
        </div>
      </section>

      <section className="venta__seccion">
        <h2>Lo que cambia en su estancia</h2>
        <div className="venta__grilla">
          {BENEFICIOS.map(({ icono: Icono, titulo, texto }) => (
            <article key={titulo} className="venta__tarjeta">
              <span className="venta__icono"><Icono size={22} aria-hidden /></span>
              <h3>{titulo}</h3>
              <p>{texto}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="venta__seccion venta__seccion--suave">
        <h2>Empezar es fácil</h2>
        <ol className="venta__pasos">
          {PASOS.map((p, i) => (
            <li key={p.titulo}><span>{i + 1}</span><div><h3>{p.titulo}</h3><p>{p.texto}</p></div></li>
          ))}
        </ol>
        <p className="venta__iconos muted"><Smartphone size={16} aria-hidden /> Celular · <MapPinned size={16} aria-hidden /> Mapa · <ShieldCheck size={16} aria-hidden /> Doble factor</p>
      </section>

      <section className="venta__seccion" id="precios">
        <h2>Precios</h2>
        <p className="muted venta__centro">Todos empiezan con 30 días gratis con todo incluido.</p>
        <div className="venta__planes">
          {PLANES.map((plan) => (
            <article key={plan.id} className={`venta__plan${plan.destacado ? ' venta__plan--destacado' : ''}`}>
              {plan.destacado && <span className="venta__cinta">El más elegido</span>}
              <h3>{plan.nombre}</h3>
              <p className="venta__precio"><strong>{plan.precio}</strong>{plan.periodo}</p>
              <p className="muted">{plan.para}</p>
              <ul>{plan.incluye.map((x) => <li key={x}>{x}</li>)}</ul>
              <Link to="/registro" className={`venta__boton${plan.destacado ? '' : ' venta__boton--claro'}`}>Empezar gratis</Link>
            </article>
          ))}
        </div>
      </section>

      <section className="venta__seccion venta__seccion--suave">
        <h2>Preguntas frecuentes</h2>
        <div className="venta__preguntas">
          {PREGUNTAS.map((q) => (
            <details key={q.p}><summary>{q.p}</summary><p>{q.r}</p></details>
          ))}
        </div>
      </section>

      <footer className="venta__pie">
        <p>AgroControl · Santa Cruz, Bolivia</p>
        <Link to="/login">Ingresar</Link>
      </footer>
    </div>
  );
}

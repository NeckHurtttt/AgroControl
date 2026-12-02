import { LogOut, Moon, Search, ShieldCheck, Smartphone, Sprout, Sun, SunMoon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import CambiarPasswordForm from '../../features/auth/components/CambiarPasswordForm';
import DobleFactorPanel from '../../features/auth/components/DobleFactorPanel';
import { useAuth } from '../../features/auth/context/useAuth';
import { NOMBRE_ROL } from '../../features/auth/permisos';
import Modal from '../ui/Modal';
import SelectorModo from '../navegacion/SelectorModo';
import BotonOpinar from '../../features/opinion/BotonOpinar';
import { abrirBuscador } from '../../shared/navegacion/eventos';
import { aplicarTema, temaGuardado, type Tema } from '../../shared/tema/tema';
import { useModoNav } from '../../shared/navegacion/modo';

const ICONO_TEMA = { sistema: SunMoon, oscuro: Moon, claro: Sun };
const NOMBRE_TEMA = { sistema: 'Tema automático', oscuro: 'Tema oscuro', claro: 'Tema claro' };
const iniciales = (nombre: string) => nombre.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]?.toUpperCase()).join('');

export default function Header() {
  const { sesion, cerrarSesion } = useAuth();
  const navigate = useNavigate();
  const modo = useModoNav();
  const [seguridad, setSeguridad] = useState(false);
  const [menu, setMenu] = useState(false);
  const [tema, setTema] = useState<Tema>(temaGuardado);
  const caja = useRef<HTMLDivElement>(null);
  const siguiente: Record<Tema, Tema> = { sistema: 'oscuro', oscuro: 'claro', claro: 'sistema' };
  const IconoTema = ICONO_TEMA[tema];

  useEffect(() => {
    if (!menu) return;
    const fuera = (e: MouseEvent) => { if (!caja.current?.contains(e.target as Node)) setMenu(false); };
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, [menu]);

  return (
    <header className="topbar">
      <div className={`topbar__marca${modo === 'lateral' ? ' topbar__marca--solo-celular' : ''}`}>
        <span className="sidebar__brand-mark"><Sprout size={20} aria-hidden /></span>
        <strong>AgroControl</strong>
      </div>
      {sesion && (
        <div className="topbar__acciones">
          <button type="button" className="topbar__buscador" onClick={abrirBuscador} aria-label="Buscar sección (Ctrl+K)">
            <Search size={17} aria-hidden /><span>Buscar sección…</span><kbd>Ctrl K</kbd>
          </button>
          <Link to="/campo" className="topbar__icono topbar__campo" title="AgroControl Campo: modo celular para el lote" aria-label="Abrir AgroControl Campo">
            <Smartphone size={18} aria-hidden />
          </Link>
          <SelectorModo />
          <BotonOpinar />
          <button type="button" className="topbar__icono" title={NOMBRE_TEMA[tema]} aria-label={NOMBRE_TEMA[tema]}
            onClick={() => { const t = siguiente[tema]; aplicarTema(t); setTema(t); }}>
            <IconoTema size={18} aria-hidden />
          </button>
          <div className="topbar__perfil" ref={caja}>
            <button type="button" className="topbar__avatar-boton" onClick={() => setMenu((v) => !v)} aria-expanded={menu}>
              <span className="topbar__avatar">{iniciales(sesion.nombreCompleto)}</span>
              <span className="topbar__user-name"><strong>{sesion.nombreCompleto.split(' ')[0]}</strong><small>{NOMBRE_ROL[sesion.rol]}</small></span>
            </button>
            {menu && (
              <div className="topbar__menu" role="menu">
                <p><strong>{sesion.nombreCompleto}</strong><small>{sesion.email}</small></p>
                <button type="button" role="menuitem" onClick={() => { setMenu(false); setSeguridad(true); }}><ShieldCheck size={16} aria-hidden /> Contraseña y seguridad</button>
                <button type="button" role="menuitem" onClick={() => { cerrarSesion(); navigate('/login', { replace: true }); }}><LogOut size={16} aria-hidden /> Salir</button>
              </div>
            )}
          </div>
        </div>
      )}
      <Modal open={seguridad} title="Seguridad de la cuenta" onClose={() => setSeguridad(false)}>
        <CambiarPasswordForm onListo={() => setSeguridad(false)} onCancelar={() => setSeguridad(false)} />
        <DobleFactorPanel />
      </Modal>
    </header>
  );
}

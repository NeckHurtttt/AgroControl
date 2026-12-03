import { CalendarDays } from 'lucide-react';
import { Fragment, useState, type ReactNode } from 'react';
import StatsGrid from '../components/common/StatsGrid';
import { useAuth } from '../features/auth/context/useAuth';
import { RecorridoInicial, ResumenSemanal } from '../features/uso/InicioExtras';
import ActivarAvisos from '../features/uso/ActivarAvisos';
import AsistentePanel from '../features/uso/AsistentePanel';
import type { Rol } from '../features/auth/models/Sesion';
import { NOMBRE_ROL } from '../features/auth/permisos';
import type { Catalogos } from '../features/campanas/utils/etiquetas';
import { resumenPor } from '../features/campanas/utils/rendimiento';
import { useCarga } from '../hooks/useCarga';
import { campanaAbierta, laborPendiente, sinAnulados } from '../shared/utils/estados';
import { cosechasPorVenir, incidenciasGraves, insumosPorReponer, laboresAtrasadas, siembrasAtrasadas } from '../shared/utils/resumenInicio';
import { formatArea } from '../utils/area';
import { formatCantidad, hoyISO } from '../utils/formato';
import { AvisosInicio } from './inicio/Avisos';
import PaisajeHero from './inicio/PaisajeHero';
import RielesSecciones from './inicio/RielesSecciones';
import { construirAvisos } from './inicio/construirAvisos';
import { cargarResumen, vacio } from './inicio/cargarResumen';
import TarjetaPagos from './inicio/TarjetaPagos';
import { TarjetaAvance, TarjetaCategorias, TarjetaCosechas, TarjetaLabores, TarjetaProduccion, TarjetaStock } from './inicio/Tarjetas';

const SALUDO: Record<Rol, string> = {
  ADMINISTRADOR: 'Configuración general: usuarios, predios, parcelas y el estado de toda la operación.',
  JEFE_DE_CAMPO: 'Planificación: campañas abiertas, labores por asignar y avance en el campo.',
  OPERARIO: 'Su agenda de campo: las labores que tiene asignadas.',
  ALMACENERO: 'Inventario: stock de insumos y cosechas registradas.',
  SUPERVISOR: 'Indicadores de la operación: avance de campañas, labores y producción.',
};


const SALUDO_HORA = { manana: 'Buen día', tarde: 'Buenas tardes', noche: 'Buenas noches' };
const momentoDelDia = () => { const h = new Date().getHours(); return h < 12 ? 'manana' as const : h < 19 ? 'tarde' as const : 'noche' as const; };

const fechaDeHoy = () =>
  new Date().toLocaleDateString('es-BO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export default function DashboardPage() {
  const { sesion, puedeVer, puede } = useAuth();
  const rol = sesion?.rol ?? 'SUPERVISOR';
  const { datos, loading, error } = useCarga(cargarResumen(rol), vacio, rol, 'inicio');
  const { predios, parcelas, cultivos, campanas, labores, insumos, usuarios, asignaciones, incidencias } = datos;
  const cosechas = sinAnulados(datos.cosechas);
  const catalogos: Catalogos = { predios, parcelas, cultivos };

  const areaTotal = parcelas.reduce((suma, parcela) => suma + (parcela.areaHa ?? 0), 0);
  const campanasAbiertas = campanas.filter(campanaAbierta);
  const pendientes = labores.filter(laborPendiente);
  const proximasLabores = [...pendientes].sort((a, b) => a.fechaPlan.localeCompare(b.fechaPlan)).slice(0, 5);
  const sinAsignar = pendientes.filter((labor) => !asignaciones.some((a) => a.laborId === labor.id)).length;
  const insumosSinStock = insumos.filter((insumo) => insumo.stockActual <= 0).length;
  const porReponer = insumosPorReponer(insumos).slice(0, 5);
  const hoy = hoyISO();
  const atrasadas = siembrasAtrasadas(campanas, hoy);
  const toneladas = cosechas.reduce((suma, c) => suma + c.toneladas, 0);
  const [fechaLarga] = useState(fechaDeHoy);
  const [momento] = useState(momentoDelDia);

  const stats: Record<Rol, { etiqueta: string; valor: string | number }[]> = {
    ADMINISTRADOR: [
      { etiqueta: 'Usuarios activos', valor: usuarios.filter((u) => u.estado === 'ACTIVO').length },
      { etiqueta: 'Predios activos', valor: predios.filter((predio) => predio.activo).length },
      { etiqueta: `Parcelas (${formatArea(areaTotal)})`, valor: parcelas.length },
      { etiqueta: 'Campañas abiertas', valor: campanasAbiertas.length },
      { etiqueta: 'Siembras atrasadas', valor: atrasadas },
    ],
    JEFE_DE_CAMPO: [
      { etiqueta: 'Campañas abiertas', valor: campanasAbiertas.length },
      { etiqueta: 'Labores pendientes', valor: pendientes.length },
      { etiqueta: 'Pendientes sin operario', valor: sinAsignar },
      { etiqueta: 'Insumos sin stock', valor: insumosSinStock },
      { etiqueta: 'Siembras atrasadas', valor: atrasadas },
    ],
    OPERARIO: [
      { etiqueta: 'Asignadas a mí', valor: labores.length },
      { etiqueta: 'Pendientes', valor: pendientes.length },
      { etiqueta: 'Ejecutadas', valor: labores.length - pendientes.length },
    ],
    ALMACENERO: [
      { etiqueta: 'Insumos', valor: insumos.length },
      { etiqueta: 'Sin stock', valor: insumosSinStock },
      { etiqueta: 'Cosechas registradas', valor: cosechas.length },
      { etiqueta: 'Cosechado (t)', valor: formatCantidad(toneladas, 't') },
    ],
    SUPERVISOR: [
      { etiqueta: 'Campañas abiertas', valor: campanasAbiertas.length },
      { etiqueta: 'Labores por hacer', valor: pendientes.length },
      { etiqueta: 'Cosechado (t)', valor: formatCantidad(toneladas, 't') },
      { etiqueta: 'Insumos sin stock', valor: insumosSinStock },
      { etiqueta: 'Siembras atrasadas', valor: atrasadas },
    ],
  };

  const avisos = construirAvisos({
    graves: incidenciasGraves(incidencias),
    laboresTarde: laboresAtrasadas(labores, hoy),
    cosechasCerca: rol === 'OPERARIO' || rol === 'ALMACENERO' ? [] : cosechasPorVenir(campanas, hoy),
    campanas,
    catalogos,
    hoy,
  }).filter((aviso) => puedeVer(aviso.seccion));

  const produccion = resumenPor(campanas, cosechas, parcelas, cultivos, (campana) => campana.cultivoId);
  const tarjetaLabores = <TarjetaLabores rol={rol} labores={proximasLabores} campanas={campanas} catalogos={catalogos} hoy={hoy} />;
  const tarjetaAvance = <TarjetaAvance rol={rol} labores={labores} campanas={campanas} catalogos={catalogos} />;
  const tarjetaPagos = <TarjetaPagos />;
  const tarjetaStock = <TarjetaStock insumos={porReponer} />;
  const tarjetaCosechas = <TarjetaCosechas cosechas={cosechas} campanas={campanas} catalogos={catalogos} />;
  const tarjetaProduccion = <TarjetaProduccion produccion={produccion} catalogos={catalogos} />;

  const tarjetaCategorias = <TarjetaCategorias insumos={insumos} />;

  const tarjetas: Record<Rol, ReactNode[]> = {
    ADMINISTRADOR: [tarjetaLabores, tarjetaAvance, tarjetaPagos, tarjetaProduccion, tarjetaStock],
    JEFE_DE_CAMPO: [tarjetaLabores, tarjetaAvance, tarjetaPagos, tarjetaProduccion, tarjetaStock],
    OPERARIO: [tarjetaLabores, tarjetaAvance],
    ALMACENERO: [tarjetaStock, tarjetaCategorias, tarjetaProduccion, tarjetaCosechas],
    SUPERVISOR: [tarjetaLabores, tarjetaAvance, tarjetaProduccion, tarjetaCosechas],
  };

  return (
    <section className="feature-page">
      <div className="inicio-hero">
        <PaisajeHero noche={momento === 'noche'} />
        <p className="eyebrow">{NOMBRE_ROL[rol].toUpperCase()}</p>
        <h1>{SALUDO_HORA[momento]}, {sesion?.nombreCompleto.split(' ')[0]}</h1>
        <p>{SALUDO[rol]}</p>
        <span className="inicio-hero__fecha"><CalendarDays size={15} aria-hidden />{fechaLarga}</span>
      </div>

      {loading && <div className="state-card">Cargando resumen...</div>}
      {!loading && error && <div className="state-card error">{error}</div>}
      {!loading && !error && (
        <>
          {rol === 'ADMINISTRADOR' && <RecorridoInicial />}
          <ActivarAvisos />
          <StatsGrid stats={stats[rol]} />
          <AvisosInicio avisos={avisos} />
          {puede('costos.ver') && <AsistentePanel />}
          {puede('costos.ver') && <ResumenSemanal />}
          <RielesSecciones />
          <div className="dashboard-grid">
            {tarjetas[rol].map((tarjeta, i) => <Fragment key={i}>{tarjeta}</Fragment>)}
          </div>
        </>
      )}
    </section>
  );
}

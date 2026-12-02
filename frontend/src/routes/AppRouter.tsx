import { lazy } from 'react';
import { Route, Routes } from 'react-router';
import MainLayout from '../layouts/MainLayout';
import NotFoundPage from '../pages/NotFoundPage';
import { RequireAuth, RequireSeccion } from '../features/auth/components/RequireAuth';
import CambiarPasswordPage from '../features/auth/pages/CambiarPasswordPage';
import LoginPage from '../features/auth/pages/LoginPage';
import RegistroPage from '../features/auth/pages/RegistroPage';
const OperadorPage = lazy(() => import('../features/uso/OperadorPage'));
const VentaPage = lazy(() => import('../features/venta/VentaPage'));
const OrigenPublicoPage = lazy(() => import('../features/origen/OrigenPublicoPage'));
const CampoPage = lazy(() => import('../features/campo/CampoPage'));
import { PAGINAS } from './paginas';

const DashboardPage = lazy(PAGINAS.inicio);
const PrediosPage = lazy(PAGINAS.predios);
const FichaPredioPage = lazy(PAGINAS.fichaPredio);
const ParcelasPage = lazy(PAGINAS.parcelas);
const FichaParcelaPage = lazy(PAGINAS.fichaParcela);
const CultivosPage = lazy(PAGINAS.cultivos);
const CampanasPage = lazy(PAGINAS.campanas);
const FichaCampanaPage = lazy(PAGINAS.fichaCampana);
const LaboresPage = lazy(PAGINAS.labores);
const InsumosPage = lazy(PAGINAS.insumos);
const CosechasPage = lazy(PAGINAS.cosechas);
const IncidenciasPage = lazy(PAGINAS.incidencias);
const MaquinariaPage = lazy(PAGINAS.maquinaria);
const PersonalPage = lazy(PAGINAS.personal);
const FinanzasPage = lazy(PAGINAS.finanzas);
const MapaPage = lazy(PAGINAS.mapa);
const ClimaPage = lazy(PAGINAS.clima);
const ImportarPage = lazy(PAGINAS.importar);
const ReporteCampanaPage = lazy(PAGINAS.reporteCampana);
const UsuariosPage = lazy(PAGINAS.usuarios);
const AuditoriaPage = lazy(PAGINAS.auditoria);

export default function AppRouter() {
  return (
    <Routes>
      <Route path="login" element={<LoginPage />} />
      <Route path="registro" element={<RegistroPage />} />
      <Route path="conocer" element={<VentaPage />} />
      {/* Lo que abre el QR de un lote: sin sesión */}
      <Route path="o/:token" element={<OrigenPublicoPage />} />
      <Route path="operador" element={<OperadorPage />} />
      <Route element={<RequireAuth />}>
        <Route path="cambiar-password" element={<CambiarPasswordPage />} />
        {/* AgroControl Campo: pantalla completa para el celular, sin menú lateral */}
        <Route path="campo" element={<CampoPage />} />
        <Route element={<MainLayout />}>
          <Route index element={<DashboardPage />} />
          <Route element={<RequireSeccion seccion="predios" />}>
            <Route path="predios" element={<PrediosPage />} />
            <Route path="predios/:id" element={<FichaPredioPage />} />
          </Route>
          <Route element={<RequireSeccion seccion="parcelas" />}>
            <Route path="parcelas" element={<ParcelasPage />} />
            <Route path="parcelas/:id" element={<FichaParcelaPage />} />
          </Route>
          <Route element={<RequireSeccion seccion="cultivos" />}>
            <Route path="cultivos" element={<CultivosPage />} />
          </Route>
          <Route element={<RequireSeccion seccion="campanas" />}>
            <Route path="campanas" element={<CampanasPage />} />
            <Route path="campanas/:id" element={<FichaCampanaPage />} />
          </Route>
          <Route element={<RequireSeccion seccion="labores" />}>
            <Route path="labores" element={<LaboresPage />} />
          </Route>
          <Route element={<RequireSeccion seccion="maquinaria" />}>
            <Route path="maquinaria" element={<MaquinariaPage />} />
          </Route>
          <Route element={<RequireSeccion seccion="personal" />}>
            <Route path="personal" element={<PersonalPage />} />
          </Route>
          <Route element={<RequireSeccion seccion="mapa" />}>
            <Route path="mapa" element={<MapaPage />} />
          </Route>
          <Route element={<RequireSeccion seccion="importar" />}>
            <Route path="importar" element={<ImportarPage />} />
          </Route>
          <Route element={<RequireSeccion seccion="clima" />}>
            <Route path="clima" element={<ClimaPage />} />
          </Route>
          <Route element={<RequireSeccion seccion="finanzas" />}>
            <Route path="finanzas" element={<FinanzasPage />} />
            <Route path="campanas/:id/reporte" element={<ReporteCampanaPage />} />
          </Route>
          <Route element={<RequireSeccion seccion="insumos" />}>
            <Route path="insumos" element={<InsumosPage />} />
          </Route>
          <Route element={<RequireSeccion seccion="cosechas" />}>
            <Route path="cosechas" element={<CosechasPage />} />
          </Route>
          <Route element={<RequireSeccion seccion="incidencias" />}>
            <Route path="incidencias" element={<IncidenciasPage />} />
          </Route>
          <Route element={<RequireSeccion seccion="usuarios" />}>
            <Route path="usuarios" element={<UsuariosPage />} />
          </Route>
          <Route element={<RequireSeccion seccion="auditoria" />}>
            <Route path="auditoria" element={<AuditoriaPage />} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  );
}

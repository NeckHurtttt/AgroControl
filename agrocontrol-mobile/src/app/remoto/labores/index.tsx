import { ClipboardList } from "lucide-react-native";
import { useState } from "react";
import { View } from "react-native";
import { ListaConsulta } from "../../../components/ListaConsulta";
import { Aviso, Boton, Fichas, Renglon, estilos } from "../../../components/ui";
import { puedeTrabajarLabores } from "../../../domain/gestion";
import { useConsulta } from "../../../hooks/useConsulta";
import { useEnvio } from "../../../hooks/useEnvio";
import { gestionApi } from "../../../infra/http/gestionApi";
import { parcelasApi } from "../../../infra/http/parcelasApi";
import { prediosApi } from "../../../infra/http/prediosApi";
import { useAuth } from "../../../state/AuthContext";
import { PALETTE } from "../../../theme/palette";

const consultar = async () => {
  const [labores, parcelas, predios] = await Promise.all([gestionApi.labores(), parcelasApi.listar(), prediosApi.listar()]);
  return labores
    .map((l) => {
      const parcela = parcelas.find((p) => p.id === l.parcelaId);
      return { ...l, lugar: parcela ? `${predios.find((p) => p.id === parcela.predioId)?.nombre ?? "?"} · ${parcela.codigo}` : "Sin parcela" };
    })
    .sort((a, b) => b.fechaPlan.localeCompare(a.fechaPlan));
};
const hoy = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
const FILTROS = [{ valor: "pendientes", texto: "Pendientes" }, { valor: "hechas", texto: "Hechas" }, { valor: "todas", texto: "Todas" }] as const;

export default function Labores() {
  const { sesion } = useAuth();
  const { datos, cargando, error, recargar } = useConsulta(consultar);
  const [filtro, setFiltro] = useState<(typeof FILTROS)[number]["valor"]>("pendientes");
  const { enviando, error: fallo, enviar } = useEnvio();
  const abierta = (estado: string) => estado !== "EJECUTADA" && estado !== "CANCELADA";
  const visibles = datos?.filter((l) => filtro === "todas" || (filtro === "pendientes" ? abierta(l.estado) : l.estado === "EJECUTADA")) ?? null;
  const cambiar = (accion: () => Promise<unknown>) => void enviar(async () => { await accion(); await recargar(); });

  return (
    <ListaConsulta
      datos={visibles} cargando={cargando} error={error} recargar={recargar} vacio="No hay labores en este grupo."
      clave={(l) => String(l.id)}
      cabecera={<View style={estilos.bloque}><Fichas opciones={FILTROS} valor={filtro} alElegir={setFiltro} />{fallo && <Aviso tipo="error" texto={fallo} />}</View>}
      pintar={(l) => (
        <Renglon icono={ClipboardList} color={PALETTE.acento} titulo={l.tipo.replaceAll("_", " ")} detalle={`${l.lugar}\n${l.estado.replaceAll("_", " ")} · ${l.fechaPlan}`} alerta={abierta(l.estado) && l.fechaPlan < hoy() ? "Atrasada" : undefined}>
          {puedeTrabajarLabores(sesion?.rol) && (l.estado === "PLANIFICADA" || l.estado === "ASIGNADA") && <Boton tipo="borde" texto="Iniciar" ocupado={enviando} alPulsar={() => cambiar(() => gestionApi.iniciarLabor(l.id))} />}
          {puedeTrabajarLabores(sesion?.rol) && l.estado === "EN_CURSO" && <Boton texto="Marcar como hecha" ocupado={enviando} alPulsar={() => cambiar(() => gestionApi.ejecutarLabor(l.id, hoy()))} />}
        </Renglon>
      )}
    />
  );
}

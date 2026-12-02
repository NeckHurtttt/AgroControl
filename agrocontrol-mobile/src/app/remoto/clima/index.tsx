import { CloudRain, Sun, Wind } from "lucide-react-native";
import { Text } from "react-native";
import { Aviso, EstadoConsulta, Pantalla, Renglon, estilos } from "../../../components/ui";
import { primeraUbicada, ventanasDeFumigacion } from "../../../domain/gestion";
import { useConsulta } from "../../../hooks/useConsulta";
import { gestionApi, pronostico } from "../../../infra/http/gestionApi";
import { PALETTE } from "../../../theme/palette";

const consultar = async () => {
  const lote = primeraUbicada((await gestionApi.mapa()).parcelas);
  return { lote, clima: lote ? await pronostico(lote.latitud!, lote.longitud!) : null };
};
const ahoraLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 13);
const dia = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00`).toLocaleDateString("es-BO", { weekday: "long", day: "numeric" });

export default function Clima() {
  const { datos, cargando, error, recargar } = useConsulta(consultar);
  const clima = datos?.clima;
  const ventanas = clima ? ventanasDeFumigacion(clima.hourly, ahoraLocal()) : [];
  return (
    <Pantalla>
      <EstadoConsulta cargando={cargando && !datos} error={error} alReintentar={recargar} />
      {datos && !datos.lote && <Aviso texto="Ninguna parcela tiene ubicación. Márquela en el mapa de la web." />}
      {clima && datos?.lote && (
        <>
          <Text style={estilos.titulo}>{datos.lote.predio} · {datos.lote.codigo}</Text>
          <Text style={estilos.subtitulo}>Cuándo fumigar (48 h)</Text>
          {ventanas.length === 0 && <Aviso tipo="error" texto="No hay horas buenas: viento, lluvia, calor o aire seco." />}
          {ventanas.map((v) => (
            <Renglon key={v.desde} icono={Wind} color={PALETTE.acento} titulo={dia(v.desde)} detalle={`De ${v.desde.slice(11, 16)} a ${v.hasta.slice(11, 13)}:59`} valor={`${v.horas} h`} />
          ))}
          <Text style={estilos.texto}>Viento de 3 a 15 km/h, ráfagas menores a 25, hasta 30 °C, humedad de 50 % o más y sin lluvia en las 2 horas siguientes.</Text>
          <Text style={estilos.subtitulo}>Próximos 7 días</Text>
          {clima.daily.time.map((t, i) => {
            const lluvia = clima.daily.precipitation_sum[i] ?? 0;
            return <Renglon key={t} icono={lluvia >= 1 ? CloudRain : Sun} color={lluvia >= 1 ? "#2B6CB0" : PALETTE.disponible} titulo={dia(t)} detalle={`${Math.round(clima.daily.temperature_2m_min[i])}° a ${Math.round(clima.daily.temperature_2m_max[i])}°`} valor={`${lluvia.toFixed(1)} mm`} />;
          })}
          <Text style={estilos.texto}>Pronóstico de Open-Meteo.com (CC BY 4.0).</Text>
        </>
      )}
    </Pantalla>
  );
}

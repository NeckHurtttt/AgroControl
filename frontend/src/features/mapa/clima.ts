export interface Pronostico {
  hourly: { time: string[]; temperature_2m: number[]; relative_humidity_2m: number[]; precipitation_probability: number[]; precipitation: number[]; wind_speed_10m: number[]; wind_gusts_10m: number[] };
  daily: { time: string[]; precipitation_sum: number[]; temperature_2m_max: number[]; temperature_2m_min: number[] };
}

// Reglas de buena práctica para pulverizar (gota fina y deriva): viento 3–15 km/h, ráfagas < 25,
// sin lluvia en las próximas 2 h, temperatura ≤ 30 °C y humedad ≥ 50 %.
export function ventanasDeFumigacion(h: Pronostico['hourly'], horas = 48) {
  const buena = (i: number) => h.wind_speed_10m[i] >= 3 && h.wind_speed_10m[i] <= 15 && h.wind_gusts_10m[i] < 25
    && h.temperature_2m[i] <= 30 && h.relative_humidity_2m[i] >= 50
    && [0, 1, 2].every((k) => (h.precipitation_probability[i + k] ?? 0) < 30 && (h.precipitation[i + k] ?? 0) < 0.2);
  // El pronóstico viene en hora local (America/La_Paz)
  const ahora = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 13);
  const inicio = Math.max(0, h.time.findIndex((t) => t.slice(0, 13) >= ahora));
  const ventanas: { desde: string; hasta: string; horas: number }[] = [];
  for (let i = inicio; i < Math.min(h.time.length, inicio + horas); i++) {
    if (!buena(i)) continue;
    const ultima = ventanas[ventanas.length - 1];
    if (ultima && ultima.hasta === h.time[i - 1]) { ultima.hasta = h.time[i]; ultima.horas++; }
    else ventanas.push({ desde: h.time[i], hasta: h.time[i], horas: 1 });
  }
  return ventanas.filter((v) => v.horas >= 2);
}


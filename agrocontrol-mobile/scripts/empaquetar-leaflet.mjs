// Copia Leaflet (frontend/node_modules) dentro de la app: el mapa no depende de un CDN.
// Uso: node scripts/empaquetar-leaflet.mjs
import { readFileSync, writeFileSync } from "node:fs";
const base = new URL("../../frontend/node_modules/leaflet/", import.meta.url);
const { version } = JSON.parse(readFileSync(new URL("package.json", base), "utf8"));
const js = readFileSync(new URL("dist/leaflet.js", base), "utf8").replace(/\/\/# sourceMappingURL.*$/m, "").replaceAll("</script", "<\\/script");
const css = readFileSync(new URL("dist/leaflet.css", base), "utf8");
writeFileSync(
  new URL("../src/infra/mapa/leaflet.generado.ts", import.meta.url),
  `// Generado por scripts/empaquetar-leaflet.mjs con Leaflet ${version} (BSD-2-Clause). No editar.\nexport const LEAFLET_JS = ${JSON.stringify(js)};\nexport const LEAFLET_CSS = ${JSON.stringify(css)};\n`,
);

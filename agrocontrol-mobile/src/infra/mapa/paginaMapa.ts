import type { Mapa } from "../../models/gestion";
import { LEAFLET_CSS, LEAFLET_JS } from "./leaflet.generado";

// Página del mapa para el WebView. Los datos viajan como JSON con "<" escapado y se pintan como texto:
// un nombre escrito por un usuario no puede convertirse en HTML.
export function paginaMapa(mapa: Mapa): string {
  const datos = JSON.stringify(mapa).replace(/</g, "\\u003c");
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${LEAFLET_CSS}
html,body,#m{height:100%;margin:0;background:#173B2A}.leaflet-popup-content{font:15px sans-serif}</style></head><body><div id="m"></div>
<script>${LEAFLET_JS}</script><script>
var d=${datos},m=L.map('m',{zoomControl:false});
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:19,attribution:'© Esri, Maxar, Earthstar Geographics'}).addTo(m);
L.control.zoom({position:'bottomleft'}).addTo(m);
var g=L.featureGroup().addTo(m);
function globo(a,b){var e=document.createElement('div'),t=document.createElement('b'),p=document.createElement('div');t.textContent=a;p.textContent=b;e.append(t,p);return e}
var C={Soya:'#4ADE80','Maíz':'#FACC15',Sorgo:'#FB923C',Trigo:'#FDE68A'};
d.parcelas.forEach(function(p){if(p.latitud===null)return;var c=C[p.cultivo]||'#FFFFFF';
var s=p.contorno?L.polygon(p.contorno,{color:c,weight:3,fillOpacity:.3}):L.circleMarker([p.latitud,p.longitud],{color:c,radius:9});
s.bindPopup(globo(p.predio+' · '+p.codigo,(p.cultivo||'Sin cultivo')+(p.areaHa?' · '+p.areaHa+' ha':''))).addTo(g)});
d.incidencias.forEach(function(i){L.circleMarker([i.latitud,i.longitud],{color:'#fff',fillColor:'#DC2626',fillOpacity:1,weight:2,radius:8}).bindPopup(globo(i.tipo,i.descripcion)).addTo(g)});
if(g.getLayers().length)m.fitBounds(g.getBounds().pad(.2));else m.setView([-17.4,-63.2],10);
</script></body></html>`;
}

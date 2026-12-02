import QRCode from 'qrcode';
import { enlaceOrigen, type LoteOrigen } from './origenService';

const escapar = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

/** Abre una hoja con 6 etiquetas iguales (bolsa, camión, guía) lista para imprimir. */
export async function imprimirEtiqueta(lote: LoteOrigen, campana: string) {
  const ventana = window.open('', '_blank', 'width=820,height=900');
  if (!ventana) return;
  const enlace = enlaceOrigen(lote.token);
  const qr = await QRCode.toDataURL(enlace, { margin: 1, width: 360, errorCorrectionLevel: 'M' });
  const detalle = [lote.toneladas !== null ? `${lote.toneladas} t` : null, lote.destino].filter(Boolean).join(' · ');
  const una = `
    <div class="et">
      <img src="${qr}" alt="QR">
      <div class="tx">
        <div class="marca">AGROCONTROL · ORIGEN</div>
        <div class="cod">${escapar(lote.codigo)}</div>
        <div class="camp">${escapar(campana)}</div>
        ${detalle ? `<div class="det">${escapar(detalle)}</div>` : ''}
        <div class="pie">Escanee para ver de qué parcela salió y qué se le aplicó</div>
      </div>
    </div>`;
  ventana.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Etiqueta ${escapar(lote.codigo)}</title>
  <style>
    @page { size: A4; margin: 10mm; }
    body { font-family: system-ui, sans-serif; margin: 0; color: #14231b; }
    .hoja { display: grid; grid-template-columns: 1fr 1fr; gap: 6mm; }
    .et { display: flex; gap: 4mm; align-items: center; border: 1.5px dashed #9aa79c; border-radius: 4mm; padding: 4mm; break-inside: avoid; }
    .et img { width: 34mm; height: 34mm; }
    .marca { font-size: 8pt; letter-spacing: .12em; font-weight: 700; color: #2f6f3e; }
    .cod { font-size: 17pt; font-weight: 800; letter-spacing: .02em; margin: 1mm 0; }
    .camp { font-size: 10pt; font-weight: 600; }
    .det { font-size: 9pt; margin-top: .5mm; }
    .pie { font-size: 7.5pt; color: #5b665d; margin-top: 2mm; }
    .aviso { font-size: 10pt; margin: 0 0 6mm; }
    @media print { .aviso { display: none; } }
  </style></head><body>
  <p class="aviso">Recorte por la línea punteada. ${escapar(enlace)}</p>
  <div class="hoja">${una.repeat(6)}</div>
  <script>window.onload = () => setTimeout(() => window.print(), 250);</script>
  </body></html>`);
  ventana.document.close();
}

import { apiFetch } from '../../api/apiClient';
import { seccionDe } from './seccion';

// Cuenta qué secciones se abren (una suma por persona, sección y día en el servidor).
// No manda qué datos se miran: solo el nombre de la sección.
let ultima = '';
export function registrarVisita(pathname: string) {
  const seccion = seccionDe(pathname);
  if (seccion === ultima) return;
  ultima = seccion;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  apiFetch('/uso/visita', { method: 'POST', body: JSON.stringify({ seccion }) }).catch(() => { /* medir nunca molesta */ });
}

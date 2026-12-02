// Tema claro/oscuro: "sistema" sigue al teléfono o la PC; la elección queda en este navegador.
export type Tema = 'sistema' | 'claro' | 'oscuro';
const CLAVE = 'agrocontrol.tema';

export function temaGuardado(): Tema {
  try {
    const t = localStorage.getItem(CLAVE);
    return t === 'claro' || t === 'oscuro' ? t : 'sistema';
  } catch {
    return 'sistema';
  }
}

export function aplicarTema(tema: Tema) {
  const raiz = document.documentElement;
  if (tema === 'sistema') raiz.removeAttribute('data-theme');
  else raiz.setAttribute('data-theme', tema === 'oscuro' ? 'dark' : 'light');
  try { localStorage.setItem(CLAVE, tema); } catch { /* sin almacenamiento: solo esta sesión */ }
}

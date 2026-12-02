// Abrir el buscador o la rueda desde cualquier pantalla (los escucha el layout).
export const abrirBuscador = () => window.dispatchEvent(new Event('agrocontrol:buscar'));
export const abrirRueda = () => window.dispatchEvent(new Event('agrocontrol:rueda'));

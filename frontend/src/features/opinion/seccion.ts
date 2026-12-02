// Solo el nombre de la sección (la primera parte de la ruta), nunca ids ni datos.
export function seccionDe(pathname: string): string {
  const primera = pathname.split('/').filter(Boolean)[0] ?? 'inicio';
  return /^[a-z_-]{1,40}$/.test(primera) ? primera : 'otra';
}

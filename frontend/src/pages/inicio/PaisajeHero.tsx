// Dibujo del encabezado del inicio: lomas sembradas en surcos y el sol (o la luna de noche).
export default function PaisajeHero({ noche }: { noche: boolean }) {
  return (
    <svg className="paisaje" viewBox="0 0 400 160" preserveAspectRatio="xMaxYMax slice" aria-hidden>
      <circle cx="320" cy="48" r="24" className={noche ? 'paisaje__luna' : 'paisaje__sol'} />
      <path d="M0 110 C 80 80, 160 95, 240 85 S 360 70, 400 80 L400 160 L0 160Z" className="paisaje__loma1" />
      <path d="M0 130 C 90 105, 200 125, 290 110 S 380 105, 400 112 L400 160 L0 160Z" className="paisaje__loma2" />
      {[0, 1, 2, 3, 4, 5, 6].map((i) => (
        <path key={i} d={`M${40 + i * 50} 160 Q ${120 + i * 40} 128 ${230 + i * 25} 118`} className="paisaje__surco" />
      ))}
    </svg>
  );
}

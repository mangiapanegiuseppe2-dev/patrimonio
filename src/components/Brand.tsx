// Intestazione con il logo e il nome dell'app (pagina iniziale).
// Il logo è lo stesso disegno dell'icona (public/favicon.svg), ma senza il quadrato di sfondo
// e con i colori del tema: oro sul colore della pagina, così va bene sia in Notte che in Avorio.
export default function Brand() {
  return (
    <header className="brand">
      <Logo />
      <span className="brand-name">OwnWise</span>
    </header>
  )
}

export function Logo({ size = 32 }: { size?: number }) {
  const gold = { stroke: 'var(--gold)' }
  return (
    <svg className="brand-logo" viewBox="-26 -28 54 54" width={size} height={size} aria-hidden="true">
      {/* cerchio */}
      <circle r="23" fill="none" strokeWidth="3" style={gold} />
      {/* piccola "interruzione" del cerchio dove esce la freccia: colore della pagina */}
      <line x1="16" y1="-9.6" x2="19.2" y2="-16.8" strokeWidth="9" strokeLinecap="round"
        style={{ stroke: 'var(--bg)' }} />
      {/* la "W" che diventa una linea in salita */}
      <polyline points="-13.9,-5.3 -6.9,10.7 0,0 6.9,10.7 20.3,-19.2" fill="none" strokeWidth="4.5"
        strokeLinecap="round" strokeLinejoin="round" style={gold} />
      {/* il rombo in cima (come sull'ultimo mese del grafico) */}
      <polygon points="21.3,-25.3 26.3,-20.3 21.3,-15.3 16.3,-20.3" style={{ fill: 'var(--gold)' }} />
    </svg>
  )
}

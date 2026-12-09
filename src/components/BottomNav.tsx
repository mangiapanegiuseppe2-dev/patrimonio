// Barra di navigazione fissa in basso: Patrimonio, Andamento, [+ dorato], Storico, Impostazioni.
// NavLink aggiunge da solo la classe "active" alla voce della pagina aperta.
import { NavLink } from 'react-router-dom'

// Icone disegnate in SVG (nessuna libreria esterna). "currentColor" = colore del testo.
const icons = {
  home: <path d="M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  chart: <path d="M3 3v18h18M7 15l4-4 3 3 6-7" />,
  list: <path d="M8 6h13M8 12h13M8 18h13M3.5 6h.01M3.5 12h.01M3.5 18h.01" />,
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </>
  ),
}

function Icon({ name }: { name: keyof typeof icons }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name]}
    </svg>
  )
}

export default function BottomNav() {
  return (
    <nav className="bottom-nav">
      {/* "end" = attiva solo sulla pagina esatta "/", non su tutte quelle che iniziano con "/" */}
      <NavLink to="/" end>
        <Icon name="home" />
        Patrimonio
      </NavLink>
      <NavLink to="/andamento">
        <Icon name="chart" />
        Andamento
      </NavLink>
      {/* bottone centrale: aggiorna il mese */}
      <NavLink to="/aggiorna" className="nav-add" aria-label="Aggiorna mese">
        <span className="nav-add-circle">
          <Icon name="plus" />
        </span>
      </NavLink>
      <NavLink to="/storico">
        <Icon name="list" />
        Storico
      </NavLink>
      <NavLink to="/impostazioni">
        <Icon name="gear" />
        Impostazioni
      </NavLink>
    </nav>
  )
}

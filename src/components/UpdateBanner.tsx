// Banner "È ora di aggiornare": compare quando lo snapshot del mese appena chiuso manca.
// (Il giorno 1 lo snapshot del mese prima non c'è ancora, quindi il banner compare
// proprio quel giorno; sparisce appena salvi.)
import { Link } from 'react-router-dom'
import type { Snapshot } from '../db/types'
import { monthName, monthToFill } from '../lib/months'

export default function UpdateBanner({ snapshots }: { snapshots: Snapshot[] }) {
  const month = monthToFill()
  if (snapshots.some((s) => s.month === month)) return null

  return (
    <Link to="/aggiorna" className="banner">
      <strong>È ora di aggiornare</strong>
      <span>Inserisci i valori di {monthName(month)} →</span>
    </Link>
  )
}

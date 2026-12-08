// Storico: un elenco dei mesi, dal più recente.
// Ogni riga mostra patrimonio netto e variazione sul mese prima.
// Toccando una riga si apre il dettaglio, con i bottoni "Modifica" ed "Elimina".
// I mesi mancanti in mezzo allo storico compaiono come righe "da compilare".
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { db } from '../db/db'
import type { AssetClass, AssetLine, MonthKey, Snapshot } from '../db/types'
import { useAssetClasses, useSnapshots } from '../hooks/useData'
import { changeFromPrevious, netWorth, savingsRate, sortByMonth } from '../lib/calc'
import { formatEuro, formatEuroSigned, formatNumber, formatPercent } from '../lib/format'
import { addMonths, monthLabel } from '../lib/months'

export default function History() {
  const snapshots = useSnapshots()
  const classes = useAssetClasses()
  const [openMonth, setOpenMonth] = useState<MonthKey | null>(null) // riga aperta

  if (!snapshots || !classes) return <main className="page" /> // caricamento

  if (snapshots.length === 0) {
    return (
      <main className="page">
        <h1>Storico</h1>
        <div className="card empty">
          <p>Nessun mese salvato.</p>
          <Link to="/aggiorna" className="button primary">Inserisci il primo mese</Link>
        </div>
      </main>
    )
  }

  // Elenco di TUTTI i mesi dal più recente al primo, compresi quelli mancanti
  const sorted = sortByMonth(snapshots)
  const first = sorted[0].month
  const months: MonthKey[] = []
  for (let m = sorted[sorted.length - 1].month; m >= first; m = addMonths(m, -1)) months.push(m)

  async function remove(month: MonthKey) {
    const ok = window.confirm(`Eliminare lo snapshot di ${monthLabel(month)}?\nL'operazione non si può annullare.`)
    if (!ok) return
    await db.snapshots.delete(month)
    setOpenMonth(null)
  }

  return (
    <main className="page">
      <h1>Storico</h1>
      <p className="muted small">
        {snapshots.length} {snapshots.length === 1 ? 'mese salvato' : 'mesi salvati'}. Tocca un mese per i dettagli.
      </p>

      <div className="card list">
        {/* intestazione delle colonne */}
        <div className="history-row header muted small">
          <span>Mese</span>
          <span>Netto</span>
          <span>Variazione</span>
        </div>

        {months.map((month) => {
          const snap = snapshots.find((s) => s.month === month)

          // --- mese mancante ---
          if (!snap) {
            return (
              <Link key={month} to={`/aggiorna/${month}`} className="history-row missing">
                <span>{monthLabel(month)}</span>
                <span className="muted">mancante</span>
                <span className="small">Compila →</span>
              </Link>
            )
          }

          // --- mese salvato ---
          const change = changeFromPrevious(snapshots, month)
          const isOpen = openMonth === month
          return (
            <div key={month} className={'history-item' + (isOpen ? ' open' : '')}>
              <button className="history-row" onClick={() => setOpenMonth(isOpen ? null : month)}
                aria-expanded={isOpen}>
                <span>{monthLabel(month)}</span>
                <span className="num">{formatEuro(netWorth(snap), 0)}</span>
                <span className={'num ' + (change ? (change.amount >= 0 ? 'positive' : 'negative') : 'muted')}>
                  {change ? formatEuroSigned(change.amount, 0) : '—'}
                </span>
              </button>
              {isOpen && <Details snap={snap} classes={classes} onDelete={() => remove(month)} />}
            </div>
          )
        })}
      </div>
    </main>
  )
}

/** Dettaglio di uno snapshot: tutte le voci + bottoni. */
function Details({ snap, classes, onDelete }: { snap: Snapshot; classes: AssetClass[]; onDelete: () => void }) {
  const rate = savingsRate(snap)
  const order = new Map(classes.map((c) => [c.id, c.order]))
  const lines = [...snap.assets].sort(
    (a, b) => (order.get(a.classId) ?? Infinity) - (order.get(b.classId) ?? Infinity),
  )
  /** Etichetta di una riga: nome attuale dell'asset class (+ quantità × prezzo se serve). */
  function lineLabel(l: AssetLine): string {
    const c = classes.find((x) => x.id === l.classId)
    const name = c?.name ?? l.name
    if (l.quantity === undefined) return name
    const unit = c?.unit ? ` ${c.unit}` : ''
    const q = formatNumber(l.quantity, Number.isInteger(l.quantity) ? 0 : 2)
    return `${name} (${q}${unit} × ${formatEuro(l.price ?? 0)})`
  }
  // ogni riga: [etichetta, valore già formattato]
  const rows: [string, string][] = [
    ['Conto bancario', formatEuro(snap.bank)],
    ...lines.map((l): [string, string] => [lineLabel(l), formatEuro(l.value)]),
    // Amex: solo se in quel mese c'era un addebito
    ...(snap.amex ? [['Carta Amex', formatEuro(-snap.amex)] as [string, string]] : []),
    ['Stipendio', formatEuro(snap.salary)],
    ['Investito in ETF', formatEuro(snap.invested)],
    ['Tasso di risparmio', rate === null ? '—' : formatPercent(rate)],
  ]

  return (
    <div className="details">
      <dl>
        {rows.map(([label, value], i) => (
          <div key={i}>
            <dt>{label}</dt>
            <dd className="num">{value}</dd>
          </div>
        ))}
      </dl>
      {snap.note && <p className="small">📝 {snap.note}</p>}
      <div className="details-actions">
        <Link to={`/aggiorna/${snap.month}`} className="button">Modifica</Link>
        <button className="danger" onClick={onDelete}>Elimina</button>
      </div>
    </div>
  )
}

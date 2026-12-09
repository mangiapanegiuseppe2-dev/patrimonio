// Storico: un elenco dei mesi, dal più recente, diviso per anno.
// Ogni riga mostra patrimonio netto e variazione sul mese prima (pillola ▲/▼).
// Toccando una riga si apre il dettaglio, con i bottoni "Modifica" ed "Elimina".
// I mesi mancanti in mezzo allo storico compaiono come righe "da compilare".
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Pill from '../components/Pill'
import { db } from '../db/db'
import type { AssetClass, AssetLine, MonthKey, Snapshot } from '../db/types'
import { useAssetClasses, useSnapshots } from '../hooks/useData'
import { changeFromPrevious, netWorth, savingsRate, sortByMonth } from '../lib/calc'
import { formatEuro, formatNumber, formatPercent } from '../lib/format'
import { addMonths, monthLabel, monthName } from '../lib/months'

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
  // ...raggruppati per anno: [["2026", [...]], ["2025", [...]]]
  const years: [string, MonthKey[]][] = []
  for (const m of months) {
    const y = m.slice(0, 4)
    if (years.at(-1)?.[0] !== y) years.push([y, []])
    years.at(-1)![1].push(m)
  }

  async function remove(month: MonthKey) {
    const ok = window.confirm(`Eliminare lo snapshot di ${monthLabel(month)}?\nL'operazione non si può annullare.`)
    if (!ok) return
    await db.snapshots.delete(month)
    setOpenMonth(null)
  }

  return (
    <main className="page">
      <h1>Storico</h1>
      <p className="text-caption subtle">
        {snapshots.length} {snapshots.length === 1 ? 'mese salvato' : 'mesi salvati'}. Tocca un mese per i dettagli.
      </p>

      {years.map(([year, yearMonths]) => (
        <section key={year}>
          <div className="form-section text-label">{year}</div>
          <div className="card list">
            {yearMonths.map((month) => {
              const snap = snapshots.find((s) => s.month === month)

              // --- mese mancante ---
              if (!snap) {
                return (
                  <Link key={month} to={`/aggiorna/${month}`} className="history-row missing">
                    <span className="text-body">{monthName(month)}</span>
                    <span className="text-caption">mancante · <span className="link">Compila ›</span></span>
                  </Link>
                )
              }

              // --- mese salvato ---
              const change = changeFromPrevious(snapshots, month)
              const isOpen = openMonth === month
              return (
                <div key={month} className={'history-item' + (isOpen ? ' open' : '')}>
                  <button className="history-row" onClick={() => setOpenMonth(isOpen ? null : month)}
                    aria-expanded={isOpen} aria-label={monthLabel(month)}>
                    <span className="text-body">{monthName(month)}</span>
                    <span className="history-values">
                      <span className="text-amount num">{formatEuro(netWorth(snap))}</span>
                      {change ? <Pill amount={change.amount} pct={change.pct} />
                        : <span className="text-caption subtle">primo mese</span>}
                    </span>
                  </button>
                  {isOpen && <Details snap={snap} classes={classes} onDelete={() => remove(month)} />}
                </div>
              )
            })}
          </div>
        </section>
      ))}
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
    return `${name} (${q}${unit} × ${formatEuro(l.price ?? 0, 2)})`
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
            <dt className="text-body">{label}</dt>
            <dd className="text-figure">{value}</dd>
          </div>
        ))}
      </dl>
      {snap.note && <p className="details-note text-caption">{snap.note}</p>}
      <div className="details-actions">
        <Link to={`/aggiorna/${snap.month}`} className="button">Modifica</Link>
        <button className="danger" onClick={onDelete}>Elimina</button>
      </div>
    </div>
  )
}

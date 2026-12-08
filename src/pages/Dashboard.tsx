// Dashboard: patrimonio netto, variazioni, ETF, risparmio e i 5 grafici.
// Tutti i numeri vengono da lib/calc.ts: qui li mettiamo solo in pagina.
import { Link } from 'react-router-dom'
import AllocationChart from '../components/charts/AllocationChart'
import AmexChart from '../components/charts/AmexChart'
import EtfChart from '../components/charts/EtfChart'
import GrowthChart from '../components/charts/GrowthChart'
import NetWorthChart from '../components/charts/NetWorthChart'
import SalaryChart from '../components/charts/SalaryChart'
import UpdateBanner from '../components/UpdateBanner'
import { amexOn } from '../db/types'
import { useAssetClasses, useSettings, useSnapshots } from '../hooks/useData'
import {
  buildSeries, changeFromPrevious, changeYearToDate, etfPerformance, investmentIds, latestSnapshot,
  netWorth, totalAssets, totalLiabilities, type Change,
} from '../lib/calc'
import { formatEuro, formatEuroSigned, formatPercent, formatPercentSigned } from '../lib/format'
import { monthLabel, monthName, snapshotDayLabel } from '../lib/months'

export default function Dashboard() {
  const snapshots = useSnapshots()
  const settings = useSettings()
  const classes = useAssetClasses()
  if (!snapshots || !settings || !classes) return <main className="page" /> // caricamento

  const latest = latestSnapshot(snapshots)

  // Nessun dato: invito a iniziare
  if (!latest) {
    return (
      <main className="page">
        <h1>Patrimonio</h1>
        <UpdateBanner snapshots={snapshots} />
        <div className="card empty">
          <p>Ancora nessun mese salvato.</p>
          <p className="small">
            Inserisci il primo mese, oppure attiva i <Link to="/impostazioni">dati di esempio</Link> per
            vedere subito i grafici.
          </p>
        </div>
      </main>
    )
  }

  const month = latest.month
  const invIds = investmentIds(classes) // asset class marcate "investimento"
  const rows = buildSeries(snapshots, settings.initialInvested, invIds)
  const fromPrev = changeFromPrevious(snapshots, month)
  const ytd = changeYearToDate(snapshots, month)
  const etf = etfPerformance(snapshots, month, settings.initialInvested, invIds)!

  // tasso di risparmio: ultimo mese e media degli ultimi 12 (investito totale / stipendio totale)
  const last12 = rows.slice(-12)
  const salary12 = last12.reduce((t, r) => t + r.salary, 0)
  const invested12 = last12.reduce((t, r) => t + r.invested, 0)
  const lastRate = rows[rows.length - 1].savingsRate
  const avgRate = salary12 > 0 ? invested12 / salary12 : null

  return (
    <main className="page">
      <h1>Patrimonio</h1>
      <UpdateBanner snapshots={snapshots} />

      {/* --- Numero principale --- */}
      <section className="card hero">
        <div className="muted small">Patrimonio netto · {monthLabel(month)} · al {snapshotDayLabel(month, false)}</div>
        <div className="hero-value">{formatEuro(netWorth(latest))}</div>
        <div className="deltas">
          <Delta label={fromPrev ? `vs ${monthName(fromPrev.fromMonth)}` : 'vs mese prima'} change={fromPrev} />
          <Delta label="Da inizio anno" change={ytd} />
        </div>
        <div className="muted small hero-foot num">
          Attivi {formatEuro(totalAssets(latest), 0)} · Debiti {formatEuro(totalLiabilities(latest), 0)}
        </div>
      </section>

      {/* --- Riquadri ETF e risparmio --- */}
      <div className="tiles">
        <section className="card tile">
          <div className="muted small">Guadagno ETF</div>
          <div className={'tile-value ' + (etf.gain >= 0 ? 'positive' : 'negative')}>
            {formatEuroSigned(etf.gain, 0)}
          </div>
          <div className="small">{etf.gainPct === null ? '—' : formatPercentSigned(etf.gainPct)}</div>
          <div className="muted small tile-foot">
            Versati {formatEuro(etf.invested, 0)}<br />Valore {formatEuro(etf.value, 0)}
          </div>
        </section>
        <section className="card tile">
          <div className="muted small">Tasso di risparmio</div>
          <div className="tile-value">{lastRate === null ? '—' : formatPercent(lastRate)}</div>
          <div className="small">a {monthName(month)}</div>
          <div className="muted small tile-foot">
            Media 12 mesi<br />{avgRate === null ? '—' : formatPercent(avgRate)}
          </div>
        </section>
      </div>

      {/* --- Grafici --- */}
      <NetWorthChart rows={rows} />
      <GrowthChart rows={rows} />
      <AllocationChart snapshot={latest} classes={classes} />
      <EtfChart rows={rows} />
      <SalaryChart rows={rows} />
      {amexOn(settings) && <AmexChart rows={rows} />}
    </main>
  )
}

/** Una variazione: "+€ 1.500 (+4,7%)" in verde, o in rosso se negativa. */
function Delta({ label, change }: { label: string; change: Change | null }) {
  return (
    <div className="delta">
      <div className="muted small">{label}</div>
      {change ? (
        <div className={change.amount >= 0 ? 'positive' : 'negative'}>
          <strong className="num">{formatEuroSigned(change.amount, 0)}</strong>
          {change.pct !== null && <span className="small"> ({formatPercentSigned(change.pct)})</span>}
        </div>
      ) : (
        <div className="muted">—</div>
      )}
    </div>
  )
}

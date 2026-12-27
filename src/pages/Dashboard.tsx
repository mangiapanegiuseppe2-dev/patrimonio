// Patrimonio (pagina iniziale): patrimonio netto, variazioni, guadagno, risparmio e allocazione.
// I grafici nel tempo stanno nella pagina Andamento (Trends.tsx).
// Tutti i numeri vengono da lib/calc.ts: qui li mettiamo solo in pagina.
import { Link } from 'react-router-dom'
import AllocationChart from '../components/charts/AllocationChart'
import Pill from '../components/Pill'
import Brand from '../components/Brand'
import UpdateBanner from '../components/UpdateBanner'
import { amexOn, DEFAULT_SALARY, DEFAULT_SALARY_DAY, type Settings } from '../db/types'
import { useAssetClasses, useSettings, useSnapshots } from '../hooks/useData'
import { cashOutlook, dayLabel, todayKey } from '../lib/amex'
import {
  buildSeries, changeFromPrevious, changeYearToDate, etfPerformance, investmentIds, latestSnapshot,
  netWorth, totalAssets, totalLiabilities, type Change,
} from '../lib/calc'
import { formatEuro, formatEuroSigned, formatPercent } from '../lib/format'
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
        <Brand />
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

  const debts = totalLiabilities(latest)

  return (
    <main className="page">
      <Brand />
      <UpdateBanner snapshots={snapshots} />

      {/* --- Numero principale --- */}
      <section className="card hero">
        <div className="text-label">Patrimonio netto</div>
        <div className="text-hero num">{formatEuro(netWorth(latest))}</div>
        <div className="text-caption hero-date">
          {monthLabel(month)} · valori al {snapshotDayLabel(month, false)}
        </div>
        <div className="deltas">
          <Delta label={fromPrev ? `vs ${monthName(fromPrev.fromMonth)}` : 'vs mese prima'} change={fromPrev} />
          <Delta label="Da inizio anno" change={ytd} />
        </div>
        <div className="hero-foot">
          <div>
            <div className="text-caption">Attivi</div>
            <div className="text-figure">{formatEuro(totalAssets(latest))}</div>
          </div>
          {debts !== 0 && (
            <div>
              <div className="text-caption">Debiti</div>
              <div className="text-figure">{formatEuro(-debts)}</div>
            </div>
          )}
        </div>
      </section>

      {/* --- Riquadri guadagno e risparmio --- */}
      <div className="tiles">
        <section className="card tile">
          <div className="text-label">Guadagno</div>
          <div className={'text-amount num ' + (etf.gain > 0 ? 'positive' : etf.gain < 0 ? 'negative' : '')}>
            {formatEuroSigned(etf.gain)}
          </div>
          <div><Pill pct={etf.gainPct} /></div>
          <div className="text-caption tile-foot">
            Versati <span className="text-figure">{formatEuro(etf.invested)}</span><br />
            Valore <span className="text-figure">{formatEuro(etf.value)}</span>
          </div>
        </section>
        <section className="card tile">
          <div className="text-label">Risparmio</div>
          <div className="text-amount num">{lastRate === null ? '—' : formatPercent(lastRate)}</div>
          <div className="text-caption subtle">a {monthName(month)}</div>
          <div className="text-caption tile-foot">
            Media 12 mesi<br />
            <span className="text-figure">{avgRate === null ? '—' : formatPercent(avgRate)}</span>
          </div>
        </section>
      </div>

      {/* liquidità dopo l'addebito Amex (solo se il campo Amex è attivo) */}
      {amexOn(settings) && <LiquidityCard settings={settings} />}

      <AllocationChart snapshot={latest} classes={classes} />

      <Link to="/andamento" className="button" style={{ width: '100%' }}>Vedi l'andamento nel tempo ›</Link>
    </main>
  )
}

/** Una variazione: etichetta + pillola "▲ +€ 1.475 · +5,3%". */
function Delta({ label, change }: { label: string; change: Change | null }) {
  return (
    <div className="delta">
      <div className="text-caption">{label}</div>
      {change ? <Pill amount={change.amount} pct={change.pct} /> : <span className="pill">—</span>}
    </div>
  )
}

/** Riquadro "Liquidità": saldo previsto dopo il prossimo addebito Amex → pagina Liquidità. */
function LiquidityCard({ settings }: { settings: Settings }) {
  const cash = settings.cash
  if (!cash) {
    return (
      <Link to="/liquidita" className="card liquidity-card">
        <div className="text-label">Liquidità</div>
        <div className="text-body">Quanto ti resta dopo l'addebito Amex? Inserisci i saldi ›</div>
      </Link>
    )
  }
  const today = todayKey()
  const next = cashOutlook({
    date: cash.date, bank: cash.bank, amex: cash.amex, salaryReceived: cash.salaryReceived,
    salary: settings.salaryEstimate ?? DEFAULT_SALARY, salaryDay: settings.salaryDay ?? DEFAULT_SALARY_DAY,
  }, today).after[0]
  return (
    <Link to="/liquidita" className="card liquidity-card">
      <div className="text-label">Liquidità dopo l'Amex del {dayLabel(next.statement.charge)}</div>
      <div className="liquidity-card-row">
        <span className={'text-amount num' + (next.balance < 0 ? ' negative' : '')}>{formatEuro(next.balance)}</span>
        <span className="text-caption subtle">{cash.date < today ? `saldi del ${dayLabel(cash.date)}` : 'Simula una spesa'} ›</span>
      </div>
    </Link>
  )
}

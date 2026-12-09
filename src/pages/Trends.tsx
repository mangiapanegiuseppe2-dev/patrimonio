// Andamento: i grafici nel tempo (patrimonio, crescita mese su mese, investimenti,
// stipendio e risparmio, Amex).
import { Link } from 'react-router-dom'
import AmexChart from '../components/charts/AmexChart'
import EtfChart from '../components/charts/EtfChart'
import GrowthChart from '../components/charts/GrowthChart'
import NetWorthChart from '../components/charts/NetWorthChart'
import SalaryChart from '../components/charts/SalaryChart'
import { amexOn } from '../db/types'
import { useAssetClasses, useSettings, useSnapshots } from '../hooks/useData'
import { buildSeries, investmentIds } from '../lib/calc'

export default function Trends() {
  const snapshots = useSnapshots()
  const settings = useSettings()
  const classes = useAssetClasses()
  if (!snapshots || !settings || !classes) return <main className="page" /> // caricamento

  const rows = buildSeries(snapshots, settings.initialInvested, investmentIds(classes))

  return (
    <main className="page">
      <h1>Andamento</h1>
      {rows.length === 0 ? (
        <div className="card empty">
          <p>Ancora nessun mese salvato.</p>
          <Link to="/aggiorna" className="button primary">Inserisci il primo mese</Link>
        </div>
      ) : (
        <>
          <NetWorthChart rows={rows} />
          <GrowthChart rows={rows} />
          <EtfChart rows={rows} />
          <SalaryChart rows={rows} />
          {/* Amex: solo se il campo è attivo (si può rimuovere dalle Impostazioni) */}
          {amexOn(settings) && <AmexChart rows={rows} />}
        </>
      )}
    </main>
  )
}

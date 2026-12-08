// Grafico 2: allocazione attuale (liquidità / ETF / orologi / oro).
// Invece di una torta usiamo UNA barra divisa in segmenti + un elenco con valori e %:
// sul telefono si legge meglio e i numeri sono sempre scritti (non serve indovinare le fette).
import type { Snapshot } from '../../db/types'
import { allocation } from '../../lib/calc'
import { formatEuro, formatPercent } from '../../lib/format'
import { ChartCard, useChartColors } from './common'

export default function AllocationChart({ snapshot }: { snapshot: Snapshot }) {
  const c = useChartColors()
  const colors = { cash: c.series1, securities: c.series2, watches: c.series3, gold: c.series4 }
  const slices = allocation(snapshot)

  return (
    <ChartCard title="Allocazione attuale" subtitle="Quota di ogni voce sugli attivi">
      {/* barra divisa in segmenti, larghi in proporzione alla quota */}
      <div className="alloc-bar" role="img" aria-label="Allocazione degli attivi">
        {slices.filter((s) => s.share > 0).map((s) => (
          <div key={s.key} style={{ flexGrow: s.share, background: colors[s.key] }}
            title={`${s.label}: ${formatPercent(s.share)}`} />
        ))}
      </div>

      {/* elenco: colore · voce · valore · % */}
      <div className="alloc-list">
        {slices.map((s) => (
          <div key={s.key} className="alloc-row">
            <i style={{ background: colors[s.key] }} />
            <span>{s.label}</span>
            <span className="num">{formatEuro(s.value, 0)}</span>
            <span className="num muted">{formatPercent(s.share)}</span>
          </div>
        ))}
      </div>
    </ChartCard>
  )
}

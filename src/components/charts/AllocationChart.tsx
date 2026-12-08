// Grafico: allocazione attuale (liquidità al netto dell'Amex + una fetta per asset class).
// Torta "a ciambella" con il patrimonio netto al centro,
// più un elenco con valori e % (così i numeri sono sempre scritti, non serve stimare le fette).
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { AssetClass, Snapshot } from '../../db/types'
import { allocation } from '../../lib/calc'
import { formatEuro, formatEuroCompact, formatPercent } from '../../lib/format'
import { ChartCard, useChartColors } from './common'

export default function AllocationChart({ snapshot, classes }: { snapshot: Snapshot; classes: AssetClass[] }) {
  const c = useChartColors()
  // Colore fisso per voce: liquidità = 1° colore, poi ogni asset class prende il colore
  // della sua posizione nelle Impostazioni (così non cambia da un mese all'altro).
  // Oltre l'ottavo colore: grigio.
  const color = (key: string) => {
    if (key === 'cash') return c.palette[0]
    const i = classes.findIndex((x) => x.id === key)
    return i >= 0 && i + 1 < c.palette.length ? c.palette[i + 1] : c.other
  }
  const slices = allocation(snapshot, classes)
  const total = slices.reduce((t, s) => t + Math.max(s.value, 0), 0)
  // la torta mostra solo le voci con un valore positivo
  const pieData = slices.filter((s) => s.value > 0)

  return (
    <ChartCard title="Allocazione attuale"
      subtitle={'Quota di ogni voce sul patrimonio' + (snapshot.amex ? " · liquidità al netto dell'Amex" : '')}>
      <div className="alloc-pie">
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie
              data={pieData}
              dataKey="value"
              nameKey="label"
              innerRadius="62%" // il "buco" della ciambella
              outerRadius="95%"
              startAngle={90} // parte da ore 12...
              endAngle={-270} // ...e gira in senso orario
              stroke={c.surface} // sottile bordo del colore di sfondo: separa le fette
              strokeWidth={2}
              isAnimationActive={false}
            >
              {pieData.map((s) => (
                <Cell key={s.key} fill={color(s.key)} />
              ))}
            </Pie>
            <Tooltip content={<PieTooltip total={total} />} />
          </PieChart>
        </ResponsiveContainer>
        {/* totale al centro della ciambella (= patrimonio netto) */}
        <div className="alloc-center">
          <div className="muted small">Netto</div>
          <strong>{formatEuroCompact(total)}</strong>
        </div>
      </div>

      {/* elenco: colore · voce · valore · % */}
      <div className="alloc-list">
        {slices.map((s) => (
          <div key={s.key} className="alloc-row">
            <i style={{ background: color(s.key) }} />
            <span>{s.label}</span>
            <span className="num">{formatEuro(s.value, 0)}</span>
            <span className="num muted">{formatPercent(s.share)}</span>
          </div>
        ))}
      </div>
    </ChartCard>
  )
}

/** Riquadro che appare toccando una fetta: voce, valore e %. */
function PieTooltip({ active, payload, total }: {
  active?: boolean
  payload?: { name?: string; value?: number; payload?: { fill?: string } }[]
  total: number
}) {
  if (!active || !payload?.length) return null
  const p = payload[0]
  const value = Number(p.value ?? 0)
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-row">
        <i style={{ background: p.payload?.fill }} />
        <span>{p.name}</span>
      </div>
      <strong className="num">{formatEuro(value)}</strong>
      <span className="muted"> · {formatPercent(total > 0 ? value / total : 0)}</span>
    </div>
  )
}

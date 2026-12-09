// Allocazione attuale: torta "a ciambella" con il patrimonio netto al centro,
// più una legenda con valori e % (così i numeri sono sempre scritti, non serve stimare le fette).
// Liquidità (al netto dell'Amex) + una fetta per asset class, ognuna col colore fisso
// della sua categoria (--chart-* del design system).
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { AssetClass, Snapshot } from '../../db/types'
import { allocation } from '../../lib/calc'
import { categoryOf } from '../../lib/categories'
import { formatEuro, formatEuroCompact, formatPercent } from '../../lib/format'
import { useChartColors } from './common'

export default function AllocationChart({ snapshot, classes }: { snapshot: Snapshot; classes: AssetClass[] }) {
  const c = useChartColors()
  // colore della voce: liquidità oppure la categoria dell'asset class
  const color = (key: string) =>
    c.category[key === 'cash' ? 'liquidita' : categoryOf(classes.find((x) => x.id === key))]

  const slices = allocation(snapshot, classes)
  const total = slices.reduce((t, s) => t + Math.max(s.value, 0), 0)
  // la torta mostra solo le voci con un valore positivo
  const pieData = slices.filter((s) => s.value > 0)

  return (
    <section className="card">
      <h2>Allocazione</h2>
      <div className="text-caption subtle">
        Quota di ogni voce sul patrimonio{snapshot.amex ? " · liquidità al netto dell'Amex" : ''}
      </div>

      <div className="alloc-pie">
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie
              data={pieData}
              dataKey="value"
              nameKey="label"
              innerRadius="64%" // il "buco" della ciambella
              outerRadius="95%"
              startAngle={90} // parte da ore 12...
              endAngle={-270} // ...e gira in senso orario
              stroke={c.surface} // sottile bordo del colore della card: separa le fette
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
          <div className="text-label">Netto</div>
          <div className="text-title num">{formatEuroCompact(total)}</div>
        </div>
      </div>

      {/* legenda: colore · voce · valore · % */}
      {slices.map((s) => (
        <div key={s.key} className="alloc-row">
          <i style={{ background: color(s.key) }} />
          <span className="text-body">{s.label}</span>
          <span className="text-figure">{formatEuro(s.value)}</span>
          <span className="text-figure">{formatPercent(s.share)}</span>
        </div>
      ))}
    </section>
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
      <strong className="text-figure">{formatEuro(value)}</strong>
      <span className="subtle"> · {formatPercent(total > 0 ? value / total : 0)}</span>
    </div>
  )
}

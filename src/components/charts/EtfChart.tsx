// Grafico 3: ETF — totale versato (cumulato) vs valore del portafoglio (due linee).
// La distanza tra le due linee è il guadagno (o la perdita) di mercato.
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { MonthRow } from '../../lib/calc'
import { formatEuroCompact } from '../../lib/format'
import { monthShortLabel } from '../../lib/months'
import { axisProps, CHART_HEIGHT, ChartCard, ChartTooltip, NotEnoughData, useChartColors, yScale } from './common'

export default function EtfChart({ rows }: { rows: MonthRow[] }) {
  const c = useChartColors()
  return (
    <ChartCard
      title="ETF: versato vs valore"
      subtitle="La distanza tra le linee è il guadagno di mercato"
      legend={[
        { label: 'Valore portafoglio', color: c.series1 },
        { label: 'Totale versato', color: c.series2 },
      ]}
    >
      {rows.length < 2 ? <NotEnoughData /> : (
        <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
          <LineChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={c.grid} vertical={false} />
            <XAxis dataKey="month" tickFormatter={monthShortLabel} minTickGap={24} {...axisProps(c)} />
            <YAxis tickFormatter={formatEuroCompact} width={58} {...yScale(rows.flatMap((r) => [r.investments, r.cumulativeInvested]))}
              axisLine={false} {...axisProps(c)} />
            <Tooltip content={<ChartTooltip />} cursor={{ stroke: c.axis, strokeWidth: 1 }} />
            <Line isAnimationActive={false} type="monotone" dataKey="investments" name="Valore" stroke={c.series1}
              strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: c.surface, strokeWidth: 2 }} />
            {/* "stepAfter": il versato sale a gradini, un versamento al mese */}
            <Line isAnimationActive={false} type="stepAfter" dataKey="cumulativeInvested" name="Versato" stroke={c.series2}
              strokeWidth={2} dot={false} activeDot={{ r: 5, stroke: c.surface, strokeWidth: 2 }} />
          </LineChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  )
}

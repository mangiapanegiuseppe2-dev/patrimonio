// Grafico 1: patrimonio netto nel tempo (linea).
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { MonthRow } from '../../lib/calc'
import { formatEuroCompact } from '../../lib/format'
import { monthShortLabel } from '../../lib/months'
import { axisProps, CHART_HEIGHT, ChartCard, ChartTooltip, NotEnoughData, useChartColors, yScale } from './common'

export default function NetWorthChart({ rows }: { rows: MonthRow[] }) {
  const c = useChartColors()
  return (
    <ChartCard title="Patrimonio netto nel tempo">
      {rows.length < 2 ? <NotEnoughData /> : (
        <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
          <LineChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={c.grid} vertical={false} />
            <XAxis dataKey="month" tickFormatter={monthShortLabel} minTickGap={24} {...axisProps(c)} />
            {/* l'asse NON parte da 0, così si vedono bene le variazioni */}
            <YAxis tickFormatter={formatEuroCompact} width={58} {...yScale(rows.map((r) => r.netWorth))}
              axisLine={false} {...axisProps(c)} />
            <Tooltip content={<ChartTooltip />} cursor={{ stroke: c.axis, strokeWidth: 1 }} />
            <Line isAnimationActive={false} type="monotone" dataKey="netWorth" name="Patrimonio netto" stroke={c.series1}
              strokeWidth={2} dot={false}
              activeDot={{ r: 5, stroke: c.surface, strokeWidth: 2 }} />
          </LineChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  )
}

// Grafico 5: saldo Amex mese per mese (barre).
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { MonthRow } from '../../lib/calc'
import { formatEuroCompact } from '../../lib/format'
import { monthShortLabel } from '../../lib/months'
import { axisProps, CHART_HEIGHT, ChartCard, ChartTooltip, NotEnoughData, useChartColors, yScale } from './common'

export default function AmexChart({ rows }: { rows: MonthRow[] }) {
  const c = useChartColors()
  const last12 = rows.slice(-12)
  return (
    <ChartCard title="Saldo Amex" subtitle="Ultimi 12 mesi">
      {last12.length < 1 ? <NotEnoughData text="Nessun dato." /> : (
        <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
          <BarChart data={last12} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={c.grid} vertical={false} />
            <XAxis dataKey="month" tickFormatter={monthShortLabel} minTickGap={16} {...axisProps(c)} />
            <YAxis tickFormatter={formatEuroCompact} width={58} {...yScale(last12.map((r) => r.amex), true)}
              axisLine={false} {...axisProps(c)} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: c.grid, opacity: 0.5 }} />
            <Bar isAnimationActive={false} dataKey="amex" name="Saldo Amex" fill={c.series2} radius={[4, 4, 0, 0]} maxBarSize={24} />
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  )
}

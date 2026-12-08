// Grafico 5: addebito Amex mese per mese (barre) + linea tratteggiata della media.
import {
  Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { averageAmex, type MonthRow } from '../../lib/calc'
import { formatEuro, formatEuroCompact } from '../../lib/format'
import { monthShortLabel } from '../../lib/months'
import { axisProps, CHART_HEIGHT, ChartCard, ChartTooltip, NotEnoughData, useChartColors, yScale } from './common'

export default function AmexChart({ rows }: { rows: MonthRow[] }) {
  const c = useChartColors()
  const last12 = rows.slice(-12)
  // media sui mesi con un addebito (i mesi a 0 sono quelli senza dato)
  const avg = averageAmex(last12)

  return (
    <ChartCard
      title="Addebito Amex"
      subtitle={avg === null ? 'Ultimi 12 mesi'
        : <>Ultimi 12 mesi · media <strong>{formatEuro(avg, 0)}</strong> al mese</>}
    >
      {last12.length < 1 ? <NotEnoughData text="Nessun dato." /> : (
        <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
          <BarChart data={last12} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={c.grid} vertical={false} />
            <XAxis dataKey="month" tickFormatter={monthShortLabel} minTickGap={16} {...axisProps(c)} />
            <YAxis tickFormatter={formatEuroCompact} width={58} {...yScale(last12.map((r) => r.amex), true)}
              axisLine={false} {...axisProps(c)} />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: c.grid, opacity: 0.5 }} />
            <Bar isAnimationActive={false} dataKey="amex" name="Addebito Amex" fill={c.series2} radius={[4, 4, 0, 0]} maxBarSize={24} />
            {/* linea della media (il valore è scritto sotto il titolo), disegnata sopra le barre */}
            {avg !== null && <ReferenceLine y={avg} stroke={c.axis} strokeWidth={1.5} strokeDasharray="4 4" />}
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  )
}

// Grafico: crescita % del patrimonio netto mese su mese (barre).
// Verde (--gain) = mese in crescita, rosso (--loss) = mese in calo. La linea tratteggiata è la media.
import {
  Bar, BarChart, CartesianGrid, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { averageMonthlyGrowth, monthlyGrowth, type MonthRow } from '../../lib/calc'
import { formatPercentSigned } from '../../lib/format'
import { monthShortLabel } from '../../lib/months'
import { axisProps, CHART_HEIGHT, ChartCard, ChartTooltip, NotEnoughData, percentTick, useChartColors, yScale } from './common'

export default function GrowthChart({ rows }: { rows: MonthRow[] }) {
  const c = useChartColors()
  // ultimi 12 mesi di variazioni (servono 13 mesi salvati per avere 12 variazioni)
  const last = rows.slice(-13)
  const growth = monthlyGrowth(last)
  const avg = averageMonthlyGrowth(last)

  return (
    <ChartCard
      title="Crescita mese su mese"
      subtitle={avg === null ? 'Ultimi 12 mesi' : <>Ultimi 12 mesi · media <strong>{formatPercentSigned(avg)}</strong> al mese</>}
    >
      {growth.length < 1 ? <NotEnoughData /> : (
        <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
          <BarChart data={growth} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid stroke={c.grid} vertical={false} />
            <XAxis dataKey="month" tickFormatter={monthShortLabel} minTickGap={16} {...axisProps(c)} />
            <YAxis tickFormatter={percentTick} width={58}
              {...yScale(growth.map((g) => g.pct), true)} axisLine={false} {...axisProps(c)} />
            <Tooltip content={<ChartTooltip format={(v) => formatPercentSigned(v)} />}
              cursor={{ fill: c.grid, opacity: 0.5 }} />
            {/* linea dello zero, più marcata della griglia */}
            <ReferenceLine y={0} stroke={c.axis} />
            {/* media mensile */}
            {avg !== null && <ReferenceLine y={avg} stroke={c.axis} strokeDasharray="4 4" />}
            <Bar isAnimationActive={false} dataKey="pct" name="Crescita" maxBarSize={24}>
              {/* colore per segno: in crescita verde, in calo rosso; angoli arrotondati verso l'esterno */}
              {growth.map((g) => (
                <Cell key={g.month} fill={g.pct >= 0 ? c.gain : c.loss}
                  // @ts-expect-error: Recharts accetta radius sulle singole celle
                  radius={g.pct >= 0 ? [4, 4, 0, 0] : [0, 0, 4, 4]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  )
}

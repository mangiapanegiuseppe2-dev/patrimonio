// Grafico 4: stipendio vs investito per mese (barre affiancate)
// + tasso di risparmio in un piccolo grafico separato SOTTO.
// (Euro e percentuali hanno scale diverse: metterli sullo stesso grafico con due assi
// confonde, quindi li teniamo in due grafici allineati.)
import {
  Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import type { MonthRow } from '../../lib/calc'
import { formatEuroCompact, formatPercent } from '../../lib/format'
import { monthShortLabel } from '../../lib/months'
import { axisProps, CHART_HEIGHT, ChartCard, ChartTooltip, NotEnoughData, useChartColors, yScale } from './common'

export default function SalaryChart({ rows }: { rows: MonthRow[] }) {
  const c = useChartColors()
  // ultimi 12 mesi: con più barre diventerebbero troppo sottili sul telefono
  const last12 = rows.slice(-12)
  // tasso come frazione (0.25 = 25%); null se lo stipendio era 0
  const rateRows = last12.map((r) => ({ month: r.month, rate: r.savingsRate }))

  return (
    <ChartCard
      title="Stipendio vs investito"
      subtitle="Ultimi 12 mesi"
      legend={[
        { label: 'Stipendio', color: c.series1 },
        { label: 'Investito', color: c.series2 },
      ]}
    >
      {last12.length < 1 ? <NotEnoughData text="Nessun dato." /> : (
        <>
          <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
            <BarChart data={last12} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barGap={2}>
              <CartesianGrid stroke={c.grid} vertical={false} />
              <XAxis dataKey="month" tickFormatter={monthShortLabel} minTickGap={16} {...axisProps(c)} />
              <YAxis tickFormatter={formatEuroCompact} width={58} {...yScale(last12.flatMap((r) => [r.salary, r.invested]), true)}
                axisLine={false} {...axisProps(c)} />
              <Tooltip content={<ChartTooltip />} cursor={{ fill: c.grid, opacity: 0.5 }} />
              {/* radius: angoli arrotondati solo in alto; maxBarSize: barre mai troppo larghe */}
              <Bar isAnimationActive={false} dataKey="salary" name="Stipendio" fill={c.series1} radius={[4, 4, 0, 0]} maxBarSize={24} />
              <Bar isAnimationActive={false} dataKey="invested" name="Investito" fill={c.series2} radius={[4, 4, 0, 0]} maxBarSize={24} />
            </BarChart>
          </ResponsiveContainer>

          <h3 className="chart-subheading">Tasso di risparmio</h3>
          <ResponsiveContainer width="100%" height={130}>
            <LineChart data={rateRows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid stroke={c.grid} vertical={false} />
              <XAxis dataKey="month" tickFormatter={monthShortLabel} minTickGap={16} {...axisProps(c)} />
              <YAxis tickFormatter={(v: number) => formatPercent(v, 0)} width={58}
                {...yScale(rateRows.map((r) => r.rate ?? 0), true)}
                axisLine={false} {...axisProps(c)} />
              <Tooltip content={<ChartTooltip format={(v) => formatPercent(v)} />}
                cursor={{ stroke: c.axis, strokeWidth: 1 }} />
              <Line isAnimationActive={false} type="monotone" dataKey="rate" name="Tasso di risparmio" stroke={c.series3}
                strokeWidth={2} dot={{ r: 3, fill: c.series3, stroke: c.surface, strokeWidth: 2 }}
                activeDot={{ r: 5, stroke: c.surface, strokeWidth: 2 }} connectNulls />
            </LineChart>
          </ResponsiveContainer>
        </>
      )}
    </ChartCard>
  )
}

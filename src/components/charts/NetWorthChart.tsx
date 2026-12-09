// Grafico 1: patrimonio netto nel tempo (linea dorata, con un rombo sull'ultimo mese).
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
            <Line isAnimationActive={false} type="monotone" dataKey="netWorth" name="Patrimonio netto" stroke={c.gold}
              strokeWidth={2}
              // nessun punto sui mesi, tranne un rombo sull'ultimo
              dot={(p: { cx?: number; cy?: number; index?: number }) =>
                p.index === rows.length - 1 && p.cx != null && p.cy != null
                  ? <LastDiamond key="last" cx={p.cx} cy={p.cy} fill={c.gold} ring={c.surface} />
                  : <g key={p.index} />}
              activeDot={{ r: 5, stroke: c.surface, strokeWidth: 2 }} />
          </LineChart>
        </ResponsiveContainer>
      )}
    </ChartCard>
  )
}

/** Rombo sull'ultimo mese: un quadrato ruotato di 45°, con un anello del colore della card. */
function LastDiamond({ cx, cy, fill, ring }: { cx: number; cy: number; fill: string; ring: string }) {
  const r = 6 // metà diagonale
  return (
    <path d={`M${cx},${cy - r} L${cx + r},${cy} L${cx},${cy + r} L${cx - r},${cy} Z`}
      fill={fill} stroke={ring} strokeWidth={2} />
  )
}

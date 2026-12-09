// Pezzi in comune tra i grafici: colori, card con titolo e legenda, tooltip.
import { useEffect, useState, type ReactNode } from 'react'
import { formatEuro, formatPercent } from '../../lib/format'
import { monthLabel } from '../../lib/months'

// ---------------------------------------------------------------------------
// Colori: li leggiamo dalle variabili CSS (styles.css), così c'è un solo posto
// dove cambiarli. Si aggiornano da soli quando cambia il tema.
// ---------------------------------------------------------------------------

export interface ChartColors {
  gold: string // serie principale (patrimonio)
  ink: string
  inkMuted: string // serie secondaria (es. "versato")
  gain: string // valori positivi
  loss: string // valori negativi, debiti
  cash: string // colore della liquidità (--chart-liquidita)
  etf: string // colore degli investimenti (--chart-etf)
  grid: string // linee della griglia
  axis: string // testo degli assi
  surface: string // sfondo della card (per gli "anelli" attorno ai punti)
  /** colori per categoria, es. category.etf = valore di --chart-etf (serve a Recharts, che non legge var()) */
  category: Record<string, string>
}

const CATEGORY_NAMES = ['liquidita', 'etf', 'oro', 'orologi', 'previdenza', 'altro']

function readColors(): ChartColors {
  const css = getComputedStyle(document.documentElement)
  const v = (name: string) => css.getPropertyValue(name).trim()
  return {
    gold: v('--gold'),
    ink: v('--ink'),
    inkMuted: v('--ink-muted'),
    gain: v('--gain'),
    loss: v('--loss'),
    cash: v('--chart-liquidita'),
    etf: v('--chart-etf'),
    grid: v('--line'),
    axis: v('--ink-subtle'),
    surface: v('--surface'),
    category: Object.fromEntries(CATEGORY_NAMES.map((n) => [n, v(`--chart-${n}`)])),
  }
}

export function useChartColors(): ChartColors {
  const [colors, setColors] = useState(readColors)
  useEffect(() => {
    const update = () => setColors(readColors())
    const media = window.matchMedia('(prefers-color-scheme: light)')
    window.addEventListener('themechange', update) // tema scelto nelle Impostazioni
    media.addEventListener('change', update) // tema del telefono cambiato
    return () => {
      window.removeEventListener('themechange', update)
      media.removeEventListener('change', update)
    }
  }, [])
  return colors
}

// ---------------------------------------------------------------------------
// Proprietà comuni di assi e griglia (stesso aspetto in tutti i grafici)
// ---------------------------------------------------------------------------

export function axisProps(colors: ChartColors) {
  return {
    stroke: colors.grid, // linea dell'asse
    tick: { fill: colors.axis, fontSize: 11 },
    tickLine: false,
  }
}

export const CHART_HEIGHT = 220

/**
 * Sceglie le tacche dell'asse Y con valori "tondi" (es. 30k, 40k, 50k invece di 33k, 38,5k...).
 * Riceve tutti i valori del grafico; se fromZero l'asse parte da 0 (per le barre).
 * Da usare così:  <YAxis ticks={t} domain={[t[0], t[t.length - 1]]} />
 */
export function niceTicks(values: number[], fromZero = false, count = 4): number[] {
  let min = Math.min(...values)
  let max = Math.max(...values)
  if (fromZero) min = Math.min(0, min)
  if (min === max) max = min + 1 // un solo valore: evitiamo un asse "piatto"

  // passo grezzo, poi arrotondato a 1, 2, 2,5 o 5 × potenza di 10
  const rawStep = (max - min) / count
  const magnitude = 10 ** Math.floor(Math.log10(rawStep))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rawStep)!

  const ticks: number[] = []
  for (let t = Math.floor(min / step) * step; t < max + step; t += step) {
    ticks.push(Math.round(t * 1e6) / 1e6) // evita 0.30000000000000004
    if (t >= max) break
  }
  return ticks
}

/** Etichetta % per l'asse: 0,05 → "5%", 0,025 → "2,5%" (decimale solo se serve). */
export function percentTick(v: number): string {
  const pct = Math.round(v * 1000) / 10 // es. 2.5
  return formatPercent(v, Number.isInteger(pct) ? 0 : 1)
}

/** Proprietà dell'asse Y già pronte a partire dai valori. */
export function yScale(values: number[], fromZero = false) {
  const ticks = niceTicks(values, fromZero)
  return { ticks, domain: [ticks[0], ticks[ticks.length - 1]] as [number, number], interval: 0 as const }
}

// ---------------------------------------------------------------------------
// Card che contiene un grafico: titolo, sottotitolo, legenda
// ---------------------------------------------------------------------------

export interface LegendItem {
  label: string
  color: string
}

interface ChartCardProps {
  title: string
  subtitle?: ReactNode
  legend?: LegendItem[] // solo se ci sono 2+ serie
  children: ReactNode
}

export function ChartCard({ title, subtitle, legend, children }: ChartCardProps) {
  return (
    <section className="card chart-card">
      <h2>{title}</h2>
      {subtitle && <div className="muted small chart-subtitle">{subtitle}</div>}
      {legend && (
        <div className="legend">
          {legend.map((item) => (
            <span key={item.label}>
              <i style={{ background: item.color }} />
              {item.label}
            </span>
          ))}
        </div>
      )}
      {children}
    </section>
  )
}

/** Messaggio al posto del grafico quando i dati non bastano. */
export function NotEnoughData({ text = 'Servono almeno 2 mesi per questo grafico.' }) {
  return <div className="empty small">{text}</div>
}

// ---------------------------------------------------------------------------
// Tooltip (il riquadro che appare toccando il grafico)
// ---------------------------------------------------------------------------

interface TooltipEntry {
  name?: string | number
  value?: number | string | (number | string)[]
  color?: string
  dataKey?: string | number
}

interface TooltipProps {
  active?: boolean
  label?: string | number
  payload?: TooltipEntry[]
  // label = mese "2026-11" (dataKey dell'asse X), mostrato come "Novembre 2026"
  /** come mostrare il valore (predefinito: euro) */
  format?: (value: number) => string
}

export function ChartTooltip({ active, label, payload, format = (v) => formatEuro(v) }: TooltipProps) {
  if (!active || !payload?.length) return null
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-label">{monthLabel(String(label))}</div>
      {payload.map((p) => (
        <div key={String(p.dataKey)} className="chart-tooltip-row">
          <i style={{ background: p.color }} />
          <span>{p.name}</span>
          <strong className="num">{typeof p.value === 'number' ? format(p.value) : '—'}</strong>
        </div>
      ))}
    </div>
  )
}

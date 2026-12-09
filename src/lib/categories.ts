// Colori fissi per categoria (design system): ogni asset class usa uno dei colori
// --chart-* definiti in ownwise-theme.css. La liquidità ha sempre --chart-liquidita.
import type { AssetClass, ChartCategory } from '../db/types'

export const CATEGORIES: { value: ChartCategory; label: string }[] = [
  { value: 'etf', label: 'ETF' },
  { value: 'oro', label: 'Oro' },
  { value: 'orologi', label: 'Orologi' },
  { value: 'previdenza', label: 'Previdenza' },
  { value: 'altro', label: 'Altro' },
]

/**
 * Categoria di colore di un'asset class: quella scelta nelle Impostazioni,
 * altrimenti una scelta automatica (Oro, Orologi, investimenti = ETF, il resto = Altro).
 */
export function categoryOf(c: AssetClass | undefined): ChartCategory {
  if (!c) return 'altro'
  if (c.color) return c.color
  if (c.id === 'gold') return 'oro'
  if (c.id === 'watches') return 'orologi'
  return c.investment ? 'etf' : 'altro'
}

/** Colore CSS di una voce dell'allocazione ('cash' = liquidità). Es. "var(--chart-etf)". */
export function categoryColor(category: ChartCategory | 'liquidita'): string {
  return `var(--chart-${category})`
}

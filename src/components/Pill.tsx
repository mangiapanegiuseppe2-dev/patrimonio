// Pillola di variazione: "▲ +€ 1.475 · +5,3%" verde, "▼ −€ 300 · −1,2%" rossa.
import { formatEuroSigned, formatPercentSigned } from '../lib/format'

interface Props {
  amount?: number // variazione in euro (facoltativa)
  pct?: number | null // variazione in frazione (0,05 = +5%)
}

export default function Pill({ amount, pct }: Props) {
  // il segno lo decide l'euro se c'è, altrimenti la percentuale (arrotondati come vengono mostrati)
  const sign = amount !== undefined ? Math.round(amount) : Math.round((pct ?? 0) * 1000)
  const tone = sign > 0 ? 'gain' : sign < 0 ? 'loss' : ''
  const parts = [
    amount !== undefined ? formatEuroSigned(amount) : null,
    pct !== undefined && pct !== null ? formatPercentSigned(pct) : null,
  ].filter(Boolean)

  return (
    <span className={'pill ' + tone}>
      {sign !== 0 && <span className="pill-arrow" aria-hidden="true">{sign > 0 ? '▲' : '▼'}</span>}
      {parts.join(' · ')}
    </span>
  )
}

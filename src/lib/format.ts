// Formattazione e lettura dei numeri in formato italiano.
// Scriviamo la formattazione "a mano" invece di usare Intl perché
// Intl in italiano NON mette il punto delle migliaia sotto 10.000 (scrive "1234,56").

/** Arrotonda a 2 decimali (evita cose tipo 0.1 + 0.2 = 0.30000000000000004). */
export function round2(n: number): number {
  return Math.round(n * 100) / 100
}

/** Meno tipografico (−), più leggibile del trattino (-) accanto alle cifre. */
export const MINUS = '\u2212'

/**
 * 1234.5 → "1.234,50" (decimals = numero di decimali).
 * minus: il segno per i negativi. Nei campi del form usiamo il trattino "-"
 * (quello che si scrive con la tastiera), nei testi il meno tipografico.
 */
export function formatNumber(n: number, decimals = 2, minus = MINUS): string {
  const [intPart, decPart] = Math.abs(n).toFixed(decimals).split('.')
  // inserisce un punto ogni 3 cifre partendo da destra
  const withDots = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const sign = n < 0 && Number(Math.abs(n).toFixed(decimals)) !== 0 ? minus : ''
  return sign + withDots + (decPart ? ',' + decPart : '')
}

/**
 * 184250 → "€ 184.250"   -981 → "−€ 981"
 * Di base senza decimali (gli importi si leggono meglio); decimals = 2 per i centesimi.
 */
export function formatEuro(n: number, decimals = 0): string {
  const s = formatNumber(n, decimals)
  return s.startsWith(MINUS) ? MINUS + '€ ' + s.slice(1) : '€ ' + s
}

/** Come formatEuro ma con il segno + davanti ai positivi (per le variazioni): "+€ 1.475". */
export function formatEuroSigned(n: number, decimals = 0): string {
  return (Number(n.toFixed(decimals)) > 0 ? '+' : '') + formatEuro(n, decimals)
}

/** Etichette corte per gli assi dei grafici: 12500 → "€ 12,5k" */
export function formatEuroCompact(n: number): string {
  const abs = Math.abs(n)
  if (abs >= 1_000_000) return formatEuro(n / 1_000_000, 1).replace(',0', '') + 'M'
  if (abs >= 1_000) return formatEuro(n / 1_000, 1).replace(',0', '') + 'k'
  return formatEuro(n, 0)
}

/** 0.1234 → "12,3%" (riceve una frazione, non un numero già moltiplicato per 100) */
export function formatPercent(fraction: number, decimals = 1): string {
  return formatNumber(fraction * 100, decimals) + '%'
}

/** Come formatPercent ma con + davanti ai positivi. */
export function formatPercentSigned(fraction: number, decimals = 1): string {
  return (Number((fraction * 100).toFixed(decimals)) > 0 ? '+' : '') + formatPercent(fraction, decimals)
}

/**
 * Legge un importo scritto dall'utente. Accetta:
 *   "1.234,56"  "1234,56"  "1234.56"  "1234"  "€ 1.234"  "  78,4 "
 * Regola: se c'è una virgola, è lei il separatore decimale e i punti sono migliaia.
 * Se non c'è virgola, i punti sono migliaia solo se seguiti da gruppi di 3 cifre
 * ("1.234" = 1234), altrimenti sono decimali ("78.4" = 78,4).
 * Restituisce null se il testo è vuoto o non è un numero.
 */
export function parseNumber(input: string): number | null {
  let s = input.replace(/[€\s]/g, '').replace(MINUS, '-')
  if (s === '') return null

  if (s.includes(',')) {
    s = s.replace(/\./g, '').replace(',', '.')
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '')
  }

  if (!/^-?\d*\.?\d+$/.test(s)) return null
  return Number(s)
}

/** Per precompilare un campo: 1234.5 → "1.234,50"; 0 → "" se emptyIfZero. */
export function toInputString(n: number, emptyIfZero = false): string {
  if (emptyIfZero && n === 0) return ''
  // niente decimali inutili: 1500 → "1.500", 78.4 → "78,40"
  if (Number.isInteger(n)) return formatNumber(n, 0, '-')
  // se 2 decimali non bastano (es. prezzo oro calcolato 109,4675) ne usiamo 4,
  // così risalvando il mese il valore non cambia di qualche centesimo
  return formatNumber(n, round2(n) === n ? 2 : 4, '-')
}

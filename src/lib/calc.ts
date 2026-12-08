// TUTTI i calcoli dell'app stanno qui.
// Sono "funzioni pure": ricevono dei dati e restituiscono un risultato,
// senza leggere il database né toccare lo schermo. Così sono facili da capire e da testare.
import type { AssetClass, AssetLine, MonthKey, Snapshot } from '../db/types'
import { addMonths, makeMonthKey, monthShortLabel, parseMonthKey } from './months'
import { round2 } from './format'

// ---------------------------------------------------------------------------
// Calcoli su un singolo snapshot
// ---------------------------------------------------------------------------

/** Somma dei valori di una lista di righe. */
export function sumLines(lines: AssetLine[]): number {
  return round2(lines.reduce((tot, line) => tot + line.value, 0))
}

/** Valore di tutte le asset class (tutto tranne il conto). */
export function assetsValue(s: Snapshot): number {
  return sumLines(s.assets)
}

/** Valore delle sole asset class indicate (es. quelle marcate "investimento"). */
export function classesValue(s: Snapshot, classIds: Iterable<string>): number {
  const ids = new Set(classIds)
  return sumLines(s.assets.filter((l) => ids.has(l.classId)))
}

/** Id delle asset class che contano come "investimento" (versato vs valore). */
export function investmentIds(classes: AssetClass[]): string[] {
  return classes.filter((c) => c.investment).map((c) => c.id)
}

/** Attivi = conto + tutte le asset class. */
export function totalAssets(s: Snapshot): number {
  return round2(s.bank + assetsValue(s))
}

/** Debiti = addebito Amex. (Se in futuro aggiungi altri debiti, sommali qui.) */
export function totalLiabilities(s: Snapshot): number {
  return round2(s.amex)
}

/** Patrimonio netto = attivi − debiti. */
export function netWorth(s: Snapshot): number {
  return round2(totalAssets(s) - totalLiabilities(s))
}

/** Tasso di risparmio = investito / stipendio. null se lo stipendio è 0. */
export function savingsRate(s: Snapshot): number | null {
  return s.salary > 0 ? s.invested / s.salary : null
}

/** Una fetta dell'allocazione (per il grafico a torta). */
export interface AllocationSlice {
  key: string // 'cash' oppure l'id dell'asset class
  label: string
  value: number
  share: number // quota sul totale (0-1)
}

/**
 * Allocazione del patrimonio: liquidità + una fetta per ogni asset class,
 * nell'ordine scelto nelle Impostazioni.
 * La liquidità è GIÀ AL NETTO dell'Amex (conto − addebito), quindi le fette
 * sommano al patrimonio netto.
 */
export function allocation(s: Snapshot, classes: AssetClass[]): AllocationSlice[] {
  const order = new Map(classes.map((c) => [c.id, c.order]))
  const lines = [...s.assets].sort(
    (a, b) => (order.get(a.classId) ?? Infinity) - (order.get(b.classId) ?? Infinity),
  )
  const parts = [
    { key: 'cash', label: 'Liquidità', value: round2(s.bank - s.amex) },
    ...lines
      .filter((l) => l.value !== 0)
      .map((l) => ({
        key: l.classId,
        label: classes.find((c) => c.id === l.classId)?.name ?? l.name,
        value: l.value,
      })),
  ]
  const total = parts.reduce((t, p) => t + Math.max(p.value, 0), 0)
  return parts.map((p) => ({ ...p, share: total > 0 ? Math.max(p.value, 0) / total : 0 }))
}

// ---------------------------------------------------------------------------
// Calcoli sullo storico (lista di snapshot)
// ---------------------------------------------------------------------------

/** Ordina gli snapshot dal più vecchio al più recente (senza modificare l'originale). */
export function sortByMonth(snapshots: Snapshot[]): Snapshot[] {
  return [...snapshots].sort((a, b) => a.month.localeCompare(b.month))
}

/** Una variazione di patrimonio netto rispetto a un mese di riferimento. */
export interface Change {
  amount: number // in euro
  pct: number | null // in frazione (0.05 = +5%); null se il riferimento è 0
  fromMonth: MonthKey // mese con cui si confronta
}

function changeBetween(from: Snapshot, to: Snapshot): Change {
  const a = netWorth(from)
  const b = netWorth(to)
  return {
    amount: round2(b - a),
    pct: a !== 0 ? (b - a) / Math.abs(a) : null,
    fromMonth: from.month,
  }
}

/**
 * Variazione rispetto al mese precedente.
 * Se il mese precedente manca, confronta con l'ultimo snapshot disponibile prima di questo.
 */
export function changeFromPrevious(snapshots: Snapshot[], month: MonthKey): Change | null {
  const sorted = sortByMonth(snapshots)
  const current = sorted.find((s) => s.month === month)
  const previous = sorted.filter((s) => s.month < month).at(-1)
  return current && previous ? changeBetween(previous, current) : null
}

/**
 * Variazione da inizio anno.
 * Riferimento = snapshot di dicembre dell'anno prima (cioè la situazione al 31/12).
 * Se manca (es. hai iniziato a usare l'app quest'anno), usa il primo snapshot dell'anno.
 */
export function changeYearToDate(snapshots: Snapshot[], month: MonthKey): Change | null {
  const current = snapshots.find((s) => s.month === month)
  if (!current) return null
  const { year } = parseMonthKey(month)
  const lastDecember = makeMonthKey(year - 1, 12)
  const base =
    snapshots.find((s) => s.month === lastDecember) ??
    sortByMonth(snapshots).find((s) => s.month.startsWith(`${year}-`) && s.month < month)
  return base ? changeBetween(base, current) : null
}

/**
 * Totale versato negli ETF fino al mese indicato (compreso):
 * capitale iniziale + somma di tutti gli "investito" mensili.
 */
export function cumulativeInvested(
  snapshots: Snapshot[],
  month: MonthKey,
  initialInvested: number,
): number {
  const sumMonthly = snapshots
    .filter((s) => s.month <= month)
    .reduce((tot, s) => tot + s.invested, 0)
  return round2(initialInvested + sumMonthly)
}

/** Guadagno/perdita di mercato degli investimenti (asset class marcate "investimento"). */
export interface EtfPerformance {
  invested: number // totale versato
  value: number // valore attuale del portafoglio
  gain: number // value − invested (in euro)
  gainPct: number | null // gain / invested
}

export function etfPerformance(
  snapshots: Snapshot[],
  month: MonthKey,
  initialInvested: number,
  investmentClassIds: string[],
): EtfPerformance | null {
  const current = snapshots.find((s) => s.month === month)
  if (!current) return null
  const invested = cumulativeInvested(snapshots, month, initialInvested)
  const value = classesValue(current, investmentClassIds)
  const gain = round2(value - invested)
  return { invested, value, gain, gainPct: invested > 0 ? gain / invested : null }
}

/** Snapshot più recente (o undefined se non ce ne sono). */
export function latestSnapshot(snapshots: Snapshot[]): Snapshot | undefined {
  return sortByMonth(snapshots).at(-1)
}

/**
 * Snapshot da usare per precompilare il form di un mese:
 * l'ultimo snapshot PRIMA di quel mese (di solito il mese precedente).
 */
export function previousSnapshot(snapshots: Snapshot[], month: MonthKey): Snapshot | undefined {
  return sortByMonth(snapshots).filter((s) => s.month < month).at(-1)
}

/** Mesi mancanti tra il primo snapshot e "fino a" (compreso). Utile per avvisi. */
export function missingMonths(snapshots: Snapshot[], upTo: MonthKey): MonthKey[] {
  const first = sortByMonth(snapshots)[0]
  if (!first) return []
  const present = new Set(snapshots.map((s) => s.month))
  const missing: MonthKey[] = []
  for (let m = first.month; m <= upTo; m = addMonths(m, 1)) {
    if (!present.has(m)) missing.push(m)
  }
  return missing
}

// ---------------------------------------------------------------------------
// Serie per i grafici: una riga per mese con tutti i numeri già calcolati
// ---------------------------------------------------------------------------

export interface MonthRow {
  month: MonthKey
  label: string // "nov 26"
  netWorth: number
  bank: number
  investments: number // valore delle asset class "investimento"
  amex: number
  salary: number
  invested: number
  savingsRate: number | null
  cumulativeInvested: number
}

export function buildSeries(
  snapshots: Snapshot[],
  initialInvested: number,
  investmentClassIds: string[] = [],
): MonthRow[] {
  let cumulative = initialInvested
  return sortByMonth(snapshots).map((s) => {
    cumulative += s.invested
    return {
      month: s.month,
      label: monthShortLabel(s.month),
      netWorth: netWorth(s),
      bank: s.bank,
      investments: classesValue(s, investmentClassIds),
      amex: s.amex,
      salary: s.salary,
      invested: s.invested,
      savingsRate: savingsRate(s),
      cumulativeInvested: round2(cumulative),
    }
  })
}

// ---------------------------------------------------------------------------
// Crescita mese su mese e medie
// ---------------------------------------------------------------------------

/** Variazione % del patrimonio netto di ogni mese rispetto al mese salvato prima. */
export function monthlyGrowth(rows: MonthRow[]): { month: MonthKey; pct: number }[] {
  const out: { month: MonthKey; pct: number }[] = []
  for (let i = 1; i < rows.length; i++) {
    const prev = rows[i - 1].netWorth
    if (prev !== 0) out.push({ month: rows[i].month, pct: (rows[i].netWorth - prev) / Math.abs(prev) })
  }
  return out
}

/**
 * Crescita media mensile "composta" tra il primo e l'ultimo mese indicati:
 * il tasso costante che, ripetuto ogni mese, porta dal primo valore all'ultimo.
 * (Più corretto della media semplice delle %: un +10% e un −10% non si annullano.)
 */
export function averageMonthlyGrowth(rows: MonthRow[]): number | null {
  if (rows.length < 2) return null
  const first = rows[0].netWorth
  const last = rows[rows.length - 1].netWorth
  if (first <= 0 || last <= 0) return null
  return (last / first) ** (1 / (rows.length - 1)) - 1
}

/** Addebito Amex medio, calcolato solo sui mesi in cui c'è un addebito (> 0). */
export function averageAmex(rows: MonthRow[]): number | null {
  const withAmex = rows.filter((r) => r.amex > 0)
  if (withAmex.length === 0) return null
  return round2(withAmex.reduce((t, r) => t + r.amex, 0) / withAmex.length)
}

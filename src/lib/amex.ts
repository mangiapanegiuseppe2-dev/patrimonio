// Liquidità e carta Amex: calcoli per la pagina "Liquidità".
//
// Come funziona la carta (impostazione dell'utente):
// - un estratto conto va dal 3 di un mese al 3 del mese dopo
//   (es. spese dal 3 novembre al 2 dicembre → estratto "3 nov – 3 dic");
// - viene addebitato sul conto l'ULTIMO giorno del mese in cui si chiude
//   (estratto "3 nov – 3 dic" → addebito il 31 dicembre).
// Quindi in ogni momento ci sono al massimo 2 estratti da pagare:
// quello già chiuso (addebito a fine mese) e quello in corso (addebito a fine mese prossimo).
//
// Le date sono stringhe "AAAA-MM-GG" (come i mesi "AAAA-MM"): facili da confrontare
// (ordine alfabetico = ordine cronologico) e senza problemi di fuso orario.
// Un estratto conto è identificato dal mese in cui INIZIA: "2026-11" = dal 3 nov al 3 dic.
import type { MonthKey } from '../db/types'
import { addMonths, makeMonthKey, parseMonthKey } from './months'

/** Giorno in cui inizia (e finisce) ogni estratto conto. */
export const CYCLE_DAY = 3

export type DateKey = string // "2026-12-24"

const SHORT_MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic']
const LONG_MONTHS = [
  'gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno',
  'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre',
]

/** Data di oggi come "AAAA-MM-GG" (ora locale del telefono). */
export function todayKey(now: Date = new Date()): DateKey {
  return makeDate(now.getFullYear(), now.getMonth() + 1, now.getDate())
}

function makeDate(year: number, month: number, day: number): DateKey {
  return `${makeMonthKey(year, month)}-${String(day).padStart(2, '0')}`
}

function parseDate(key: DateKey): { year: number; month: number; day: number } {
  const [year, month, day] = key.split('-').map(Number)
  return { year, month, day }
}

/** Numero di giorni di un mese: daysInMonth("2027-02") → 28. */
export function daysInMonth(month: MonthKey): number {
  const { year, month: m } = parseMonthKey(month)
  return new Date(year, m, 0).getDate() // giorno 0 del mese dopo = ultimo giorno di questo
}

/** Una data in un certo mese; se il giorno non esiste (es. 31 febbraio) usa l'ultimo. */
function dayOfMonth(month: MonthKey, day: number): DateKey {
  const { year, month: m } = parseMonthKey(month)
  return makeDate(year, m, Math.min(day, daysInMonth(month)))
}

/** "2026-12-31" → "31 dic" (con long: "31 dicembre"). */
export function dayLabel(key: DateKey, long = false): string {
  const { month, day } = parseDate(key)
  return `${day} ${(long ? LONG_MONTHS : SHORT_MONTHS)[month - 1]}`
}

// ---------------------------------------------------------------------------
// Estratti conto
// ---------------------------------------------------------------------------

export interface Statement {
  start: MonthKey // identificativo: mese in cui inizia
  from: DateKey // primo giorno (il 3)
  to: DateKey // il 3 del mese dopo, quando si chiude
  charge: DateKey // giorno dell'addebito sul conto (ultimo del mese di chiusura)
}

/** L'estratto conto che inizia nel mese indicato. */
export function statement(start: MonthKey): Statement {
  const end = addMonths(start, 1)
  return {
    start,
    from: dayOfMonth(start, CYCLE_DAY),
    to: dayOfMonth(end, CYCLE_DAY),
    charge: dayOfMonth(end, 31), // 31 → ultimo giorno del mese
  }
}

/** "3 nov – 3 dic" */
export function statementLabel(s: Statement): string {
  return `${dayLabel(s.from)} – ${dayLabel(s.to)}`
}

/** In quale estratto conto finisce una spesa fatta in quella data. */
export function statementOf(date: DateKey): MonthKey {
  const { year, month, day } = parseDate(date)
  const thisMonth = makeMonthKey(year, month)
  return day >= CYCLE_DAY ? thisMonth : addMonths(thisMonth, -1)
}

/**
 * Estratti conto ancora da pagare in quella data, dal più vecchio:
 * quello già chiuso (se l'addebito non è ancora passato) e quello in corso.
 * Il giorno dell'addebito l'estratto conta ancora come "da pagare".
 */
export function pendingStatements(date: DateKey): Statement[] {
  const open = statementOf(date)
  const closed = statement(addMonths(open, -1))
  return closed.charge >= date ? [closed, statement(open)] : [statement(open)]
}

// ---------------------------------------------------------------------------
// Proiezione della liquidità
// ---------------------------------------------------------------------------

export interface CashEvent {
  date: DateKey
  kind: 'start' | 'salary' | 'amex'
  amount: number // + entrata, − uscita (0 per il punto di partenza)
  balance: number // saldo del conto DOPO questo movimento
  statement?: Statement // per gli addebiti Amex
}

export interface ProjectionInput {
  date: DateKey // giorno del saldo di partenza
  bank: number // saldo del conto quel giorno
  salary: number // stipendio netto stimato
  salaryDay: number // giorno del mese in cui arriva (prima dell'addebito Amex)
  amex: Record<MonthKey, number> // importo di ogni estratto conto (mancante = 0)
  until: DateKey // ultimo giorno da calcolare
  salaryReceived?: boolean // stipendio del mese di partenza già compreso nel saldo
}

/**
 * Saldo del conto da "date" a "until": parte dal saldo di quel giorno, aggiunge gli stipendi
 * e toglie gli addebiti Amex, in ordine di data.
 * - stipendio: quello del mese di "date" si conta sempre, qualunque giorno sia (arriva comunque
 *   prima dell'Amex), a meno che salaryReceived dica che è già nel saldo;
 * - stesso giorno: prima lo stipendio, poi l'addebito.
 */
export function projectCash(p: ProjectionInput): CashEvent[] {
  const moves: Omit<CashEvent, 'balance'>[] = []
  const startMonth = p.date.slice(0, 7)
  const lastMonth = p.until.slice(0, 7)

  for (let m = startMonth; m <= lastMonth; m = addMonths(m, 1)) {
    const payday = dayOfMonth(m, p.salaryDay)
    const late = !p.salaryReceived && m === startMonth && payday <= p.date
    const arrives = late ? p.date : payday
    if (p.salary !== 0 && (late || payday > p.date) && arrives <= p.until) {
      moves.push({ date: arrives, kind: 'salary', amount: p.salary })
    }
    // l'estratto addebitato a fine di questo mese è quello iniziato il mese prima
    const s = statement(addMonths(m, -1))
    if (s.charge >= p.date && s.charge <= p.until) {
      moves.push({ date: s.charge, kind: 'amex', amount: -(p.amex[s.start] ?? 0), statement: s })
    }
  }
  // in ordine di data; a parità di giorno lo stipendio prima dell'addebito
  moves.sort((a, b) => a.date.localeCompare(b.date) || (a.kind === 'salary' ? -1 : 1))

  let balance = p.bank
  const events: CashEvent[] = [{ date: p.date, kind: 'start', amount: 0, balance }]
  for (const mv of moves) {
    balance = Math.round((balance + mv.amount) * 100) / 100
    events.push({ ...mv, balance })
  }
  return events
}

/** Il giorno dello stipendio di quel mese è già passato (o è proprio quel giorno)? */
export function paydayReached(date: DateKey, salaryDay: number): boolean {
  return dayOfMonth(date.slice(0, 7), salaryDay) <= date
}

/** Saldo subito dopo l'addebito di un estratto conto (null se non è nella proiezione). */
export function balanceAfterCharge(events: CashEvent[], s: Statement): number | null {
  const e = events.find((x) => x.kind === 'amex' && x.statement?.start === s.start)
  return e ? e.balance : null
}

// ---------------------------------------------------------------------------
// Dalle impostazioni salvate alla proiezione (usato da pagina Liquidità e Patrimonio)
// ---------------------------------------------------------------------------

export interface CashOutlook {
  pending: Statement[] // estratti da pagare oggi
  events: CashEvent[] // proiezione fino all'ultimo addebito noto
  /** saldo dopo ogni addebito da pagare */
  after: { statement: Statement; balance: number }[]
}

/**
 * input.date è il giorno del SALDO, non oggi: così stipendi e addebiti arrivati
 * tra il saldo e oggi vengono contati.
 */
export function cashOutlook(
  input: Omit<ProjectionInput, 'until'>,
  today: DateKey,
): CashOutlook {
  const pending = pendingStatements(today)
  const events = projectCash({ ...input, until: pending[pending.length - 1].charge })
  const after = pending.map((s) => ({ statement: s, balance: balanceAfterCharge(events, s) ?? input.bank }))
  return { pending, events, after }
}

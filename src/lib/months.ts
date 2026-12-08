// Utilità per i mesi. Lavoriamo con stringhe "AAAA-MM" invece che con Date:
// sono semplici da confrontare (ordine alfabetico = ordine cronologico)
// e non hanno problemi di fuso orario.
import type { MonthKey } from '../db/types'

const MONTH_NAMES = [
  'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
  'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre',
]

/** Costruisce la chiave "AAAA-MM" da anno e mese (mese 1-12). */
export function makeMonthKey(year: number, month: number): MonthKey {
  return `${year}-${String(month).padStart(2, '0')}`
}

/** Divide "2026-11" in { year: 2026, month: 11 }. */
export function parseMonthKey(key: MonthKey): { year: number; month: number } {
  const [y, m] = key.split('-').map(Number)
  return { year: y, month: m }
}

/** Mese di una data, es. 8 dic 2026 → "2026-12". */
export function monthOf(date: Date): MonthKey {
  return makeMonthKey(date.getFullYear(), date.getMonth() + 1)
}

/** Aggiunge (o toglie, se negativo) dei mesi: addMonths("2026-01", -1) → "2025-12". */
export function addMonths(key: MonthKey, delta: number): MonthKey {
  const { year, month } = parseMonthKey(key)
  const total = year * 12 + (month - 1) + delta
  return makeMonthKey(Math.floor(total / 12), (total % 12) + 1)
}

/**
 * Il mese da compilare oggi: il mese APPENA CHIUSO.
 * Es. il 1° dicembre si compila "Novembre".
 */
export function monthToFill(today: Date = new Date()): MonthKey {
  return addMonths(monthOf(today), -1)
}

/** "2026-11" → "Novembre 2026" */
export function monthLabel(key: MonthKey): string {
  const { year, month } = parseMonthKey(key)
  return `${MONTH_NAMES[month - 1]} ${year}`
}

/** "2026-11" → "nov 26" (etichetta corta per i grafici) */
export function monthShortLabel(key: MonthKey): string {
  const { year, month } = parseMonthKey(key)
  return `${MONTH_NAMES[month - 1].slice(0, 3).toLowerCase()} ${String(year).slice(2)}`
}

/** "2026-11" → "Novembre" (solo il nome) */
export function monthName(key: MonthKey): string {
  return MONTH_NAMES[parseMonthKey(key).month - 1]
}

/**
 * Giorno in cui si compila lo snapshot: il 1° del mese DOPO.
 * "2026-11" → "1° dicembre 2026"  (con withYear=false → "1° dicembre")
 */
export function snapshotDayLabel(key: MonthKey, withYear = true): string {
  const next = addMonths(key, 1)
  const { year } = parseMonthKey(next)
  const name = monthName(next).toLowerCase()
  return withYear ? `1° ${name} ${year}` : `1° ${name}`
}

// Tipi dei dati salvati nell'app.
// Tutti gli importi sono in euro (numeri con decimali, es. 1234.56).

/** Mese nel formato "AAAA-MM", es. "2026-11". È anche la chiave dello snapshot. */
export type MonthKey = string

/** Un titolo/ETF del portafoglio (anagrafica gestita nelle Impostazioni). */
export interface Holding {
  id: string
  name: string // es. "VWCE"
  archived: boolean // true = venduto: non compare più nel form, ma resta nello storico
}

/** Un orologio (anagrafica gestita nelle Impostazioni). */
export interface Watch {
  id: string
  name: string // es. "Omega Seamaster"
  archived: boolean
}

/**
 * Una riga "nome + valore" dentro uno snapshot.
 * Copiamo anche il nome: così lo storico resta leggibile
 * anche se in futuro rinomini o archivi il titolo/orologio.
 */
export interface ValueLine {
  id: string
  name: string
  value: number
}

/** Id speciale usato quando il portafoglio non è diviso per titolo. */
export const TOTAL_LINE_ID = 'totale'

/**
 * Lo snapshot di un mese (il mese appena chiuso).
 * Es. il 1° dicembre inserisci lo snapshot "2026-11".
 */
export interface Snapshot {
  month: MonthKey

  // --- Attivi ---
  bank: number // saldo conto bancario
  securities: ValueLine[] // valore titoli (una riga per titolo, oppure una sola riga "totale")
  watches: ValueLine[] // valore stimato di ogni orologio
  goldGrams: number // grammi d'oro posseduti
  goldPricePerGram: number // prezzo €/grammo (il valore dell'oro si calcola, non si salva)

  // --- Debiti ---
  amex: number // saldo da pagare della carta Amex

  // --- Flussi del mese ---
  salary: number // stipendio ricevuto
  invested: number // importo investito in ETF nel mese

  note?: string
  updatedAt: number // data dell'ultima modifica (millisecondi)
}

/** Impostazioni salvate nel database (una sola riga con id "main"). */
export interface Settings {
  id: 'main'
  /** Capitale già investito prima di iniziare a usare l'app. */
  initialInvested: number
  /** Data dell'ultimo export del backup (per ricordarti di farlo). */
  lastBackupAt?: number
}

export const DEFAULT_SETTINGS: Settings = { id: 'main', initialInvested: 0 }

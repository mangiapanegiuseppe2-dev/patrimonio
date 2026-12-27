// Tipi dei dati salvati nell'app.
// Tutti gli importi sono in euro (numeri con decimali, es. 1234.56).

/** Mese nel formato "AAAA-MM", es. "2026-11". È anche la chiave dello snapshot. */
export type MonthKey = string

/**
 * Un'asset class personalizzata (gestita nelle Impostazioni), es. "ETF", "Orologi", "Oro".
 * Il conto bancario NON è un'asset class: è sempre presente.
 */
export interface AssetClass {
  id: string
  name: string
  /**
   * Come si inserisce il valore nel form:
   * - 'value'    → un importo in euro
   * - 'quantity' → quantità × prezzo unitario (es. grammi × €/g)
   */
  kind: 'value' | 'quantity'
  unit?: string // unità della quantità, es. "g" (solo per kind 'quantity')
  investment: boolean // true = conta nel "versato vs valore" e nel guadagno ETF
  stable: boolean // true = cambia di rado: nel form la sezione parte chiusa
  archived: boolean // true = venduta: sparisce dal form ma resta nello storico
  order: number // posizione nell'elenco (form, grafici)
  /** Colore nel grafico (categoria del design system). Se manca si sceglie in automatico. */
  color?: ChartCategory
}

/** Categorie di colore del design system (variabili --chart-* in ownwise-theme.css). */
export type ChartCategory = 'etf' | 'oro' | 'orologi' | 'previdenza' | 'altro'

/**
 * Il valore di un'asset class in uno snapshot.
 * Copiamo anche il nome: così lo storico resta leggibile anche se in futuro
 * rinomini o archivi l'asset class.
 */
export interface AssetLine {
  classId: string
  name: string
  value: number // valore in euro (per 'quantity' = quantità × prezzo, calcolato al salvataggio)
  quantity?: number // solo per 'quantity'
  price?: number // solo per 'quantity': prezzo unitario
}

/**
 * Lo snapshot di un mese (il mese appena chiuso).
 * Es. il 1° dicembre inserisci lo snapshot "2026-11".
 */
export interface Snapshot {
  month: MonthKey

  // --- Attivi ---
  bank: number // saldo conto bancario (prima dell'addebito Amex)
  assets: AssetLine[] // una riga per asset class

  // --- Debiti ---
  amex: number // importo Amex addebitato il giorno in cui compili

  // --- Flussi del mese ---
  salary: number // stipendio ricevuto
  invested: number // importo investito nel mese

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
  /** Campo "Carta Amex" attivo? (assente = sì). Se lo rimuovi, sparisce da form e grafici. */
  amexEnabled?: boolean
  /** Pagina Liquidità: stipendio netto stimato (assente = 1.800 €). */
  salaryEstimate?: number
  /** Pagina Liquidità: giorno del mese in cui arriva lo stipendio (assente = 27). */
  salaryDay?: number
  /** Pagina Liquidità: ultimi saldi inseriti (conto + estratti Amex da pagare). */
  cash?: CashPlan
}

/** Saldi inseriti nella pagina Liquidità. */
export interface CashPlan {
  date: string // giorno in cui hai inserito il saldo del conto, "AAAA-MM-GG"
  bank: number // saldo del conto quel giorno
  amex: Record<MonthKey, number> // importo per estratto conto (chiave = mese di inizio, es. "2026-11")
  /** true = lo stipendio di quel mese è già compreso nel saldo (assente = no, va aggiunto). */
  salaryReceived?: boolean
}

export const DEFAULT_SALARY = 1800
export const DEFAULT_SALARY_DAY = 27

export const DEFAULT_SETTINGS: Settings = { id: 'main', initialInvested: 0 }

/** true se il campo Amex è attivo nelle impostazioni. */
export const amexOn = (s: Settings) => s.amexEnabled !== false

// ---------------------------------------------------------------------------
// Formato VECCHIO (versione 1), usato solo per convertire dati e backup esistenti
// ---------------------------------------------------------------------------

export interface LegacyValueLine {
  id: string
  name: string
  value: number
}

export interface LegacySnapshot {
  month: MonthKey
  bank: number
  securities: LegacyValueLine[]
  watches: LegacyValueLine[]
  goldGrams: number
  goldPricePerGram: number
  amex: number
  salary: number
  invested: number
  note?: string
  updatedAt: number
}

/** Titolo/ETF o orologio del vecchio formato. */
export interface LegacyItem {
  id: string
  name: string
  archived: boolean
}

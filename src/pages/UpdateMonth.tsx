// "Aggiorna mese": il form dello snapshot mensile.
//
// Come funziona:
// 1. UpdateMonth capisce QUALE mese compilare (dall'indirizzo, o il mese appena chiuso)
//    e carica i dati dal database.
// 2. Prepara i valori iniziali: se il mese è già salvato usa i suoi valori (modifica),
//    altrimenti copia quelli del mese precedente (così cambi solo ciò che è cambiato).
// 3. MonthForm mostra i campi, calcola il riepilogo mentre scrivi e salva.
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import MoneyInput from '../components/MoneyInput'
import { db } from '../db/db'
import { TOTAL_LINE_ID, type Holding, type MonthKey, type Snapshot, type ValueLine, type Watch } from '../db/types'
import { useHoldings, useSnapshots, useWatches } from '../hooks/useData'
import { goldValue, netWorth, previousSnapshot, sumLines, totalAssets, totalLiabilities } from '../lib/calc'
import { formatEuro, formatEuroSigned, parseNumber, toInputString } from '../lib/format'
import { monthLabel, monthOf, monthToFill, snapshotDayLabel } from '../lib/months'

// ---------------------------------------------------------------------------
// Stato del form: tutti i valori sono TESTO (quello che scrivi), non numeri
// ---------------------------------------------------------------------------

interface LineField {
  id: string
  name: string
  value: string
}

interface FormState {
  bank: string
  securities: LineField[]
  watches: LineField[]
  goldGrams: string
  goldPrice: string
  amex: string
  salary: string
  invested: string
  note: string
}

/** Testo → numero. Campo vuoto = 0. (I campi non validi bloccano il salvataggio, vedi hasErrors) */
// Arrotonda a 4 decimali (non 2): il prezzo dell'oro può averne di più (es. 109,4675 €/g)
// e arrotondarlo cambierebbe di qualche centesimo il valore dell'oro.
function num(text: string): number {
  return Math.round((parseNumber(text) ?? 0) * 10_000) / 10_000
}

/**
 * Prepara le righe di titoli o orologi:
 * una riga per ogni voce attiva (non archiviata), col valore preso da "source".
 * In modifica (keepOthers) teniamo anche le righe già salvate di voci poi archiviate,
 * così modificare un mese vecchio non le cancella.
 */
function buildLines(
  items: (Holding | Watch)[],
  source: ValueLine[] | undefined,
  keepOthers: boolean,
): LineField[] {
  const rows = items
    .filter((item) => !item.archived)
    .map((item) => {
      const saved = source?.find((l) => l.id === item.id)
      return { id: item.id, name: item.name, value: toInputString(saved?.value ?? 0, true) }
    })
  if (keepOthers && source) {
    for (const line of source) {
      if (!rows.some((r) => r.id === line.id)) {
        rows.push({ id: line.id, name: line.name, value: toInputString(line.value, true) })
      }
    }
  }
  return rows
}

function buildInitialForm(
  existing: Snapshot | undefined,
  previous: Snapshot | undefined,
  holdings: Holding[],
  watches: Watch[],
): FormState {
  const source = existing ?? previous // da dove prendere i valori
  const isEdit = existing !== undefined

  // Titoli e orologi: se non ne hai definiti in Impostazioni, c'è un solo campo "Valore totale"
  // (che riparte dal totale del mese prima)
  function linesOrTotal(items: (Holding | Watch)[], lines: ValueLine[] | undefined): LineField[] {
    if (items.some((i) => !i.archived)) return buildLines(items, lines, isEdit)
    const total = lines ? sumLines(lines) : 0
    return [{ id: TOTAL_LINE_ID, name: 'Valore totale', value: toInputString(total, true) }]
  }

  return {
    bank: toInputString(source?.bank ?? 0, true),
    securities: linesOrTotal(holdings, source?.securities),
    watches: linesOrTotal(watches, source?.watches),
    goldGrams: toInputString(source?.goldGrams ?? 0, true),
    goldPrice: toInputString(source?.goldPricePerGram ?? 0, true),
    amex: toInputString(source?.amex ?? 0, true),
    salary: toInputString(source?.salary ?? 0, true),
    invested: toInputString(source?.invested ?? 0, true),
    note: isEdit ? (existing.note ?? '') : '', // la nota non si copia dal mese prima
  }
}

/** Converte il form in uno Snapshot da salvare. */
function formToSnapshot(month: MonthKey, f: FormState): Snapshot {
  const toLines = (rows: LineField[]): ValueLine[] =>
    rows.map((r) => ({ id: r.id, name: r.name, value: num(r.value) }))
  return {
    month,
    bank: num(f.bank),
    securities: toLines(f.securities),
    watches: toLines(f.watches),
    goldGrams: num(f.goldGrams),
    goldPricePerGram: num(f.goldPrice),
    amex: num(f.amex),
    salary: num(f.salary),
    invested: num(f.invested),
    note: f.note.trim() || undefined,
    updatedAt: Date.now(),
  }
}

/** true se almeno un campo contiene testo che non è un numero. */
function hasErrors(f: FormState): boolean {
  const texts = [
    f.bank, f.goldGrams, f.goldPrice, f.amex, f.salary, f.invested,
    ...f.securities.map((r) => r.value),
    ...f.watches.map((r) => r.value),
  ]
  return texts.some((t) => t.trim() !== '' && parseNumber(t) === null)
}

// ---------------------------------------------------------------------------
// Pagina: sceglie il mese e carica i dati
// ---------------------------------------------------------------------------

export default function UpdateMonth() {
  const params = useParams()
  // mese dall'indirizzo (/aggiorna/2026-10) se valido, altrimenti il mese appena chiuso
  const month = params.month && /^\d{4}-\d{2}$/.test(params.month) ? params.month : monthToFill()

  const snapshots = useSnapshots()
  const holdings = useHoldings()
  const watches = useWatches()

  // dati ancora in caricamento
  if (!snapshots || !holdings || !watches) return <main className="page" />

  const existing = snapshots.find((s) => s.month === month)
  const previous = previousSnapshot(snapshots, month)

  return (
    // key={month}: se cambi mese, il form riparte da zero con i nuovi valori
    <MonthForm
      key={month}
      month={month}
      existing={existing}
      previous={previous}
      initial={buildInitialForm(existing, previous, holdings, watches)}
    />
  )
}

// ---------------------------------------------------------------------------
// Il form vero e proprio
// ---------------------------------------------------------------------------

interface FormProps {
  month: MonthKey
  existing: Snapshot | undefined
  previous: Snapshot | undefined
  initial: FormState
}

function MonthForm({ month, existing, previous, initial }: FormProps) {
  const navigate = useNavigate()
  const [form, setForm] = useState<FormState>(initial)
  const [saving, setSaving] = useState(false)
  // Orologi: la sezione parte CHIUSA se c'è già un valore (di solito non cambia da un mese all'altro)
  const [watchesOpen, setWatchesOpen] = useState(
    () => initial.watches.every((r) => (parseNumber(r.value) ?? 0) === 0),
  )

  /** Aggiorna un campo semplice, es. set('bank', '1.234') */
  function set(field: keyof Omit<FormState, 'securities' | 'watches'>, value: string) {
    setForm((f) => ({ ...f, [field]: value }))
  }

  /** Aggiorna una riga di titoli o orologi */
  function setLine(list: 'securities' | 'watches', id: string, value: string) {
    setForm((f) => ({
      ...f,
      [list]: f[list].map((row) => (row.id === id ? { ...row, value } : row)),
    }))
  }

  // Riepilogo ricalcolato a ogni tasto premuto
  const draft = formToSnapshot(month, form)
  const errors = hasErrors(form)
  const change = previous ? netWorth(draft) - netWorth(previous) : null

  async function save() {
    if (errors) return
    setSaving(true)
    await db.snapshots.put(draft) // "put" = crea o sovrascrive lo snapshot di quel mese
    navigate('/')
  }

  return (
    <main className="page">
      <h1>Aggiorna mese</h1>

      {/* --- Scelta del mese --- */}
      <section className="card">
        <div className="field">
          <label htmlFor="month">Mese</label>
          <input
            id="month"
            type="month"
            value={month}
            max={monthOf(new Date())}
            onChange={(e) => e.target.value && navigate(`/aggiorna/${e.target.value}`, { replace: true })}
          />
        </div>
        {/* promemoria: si compila il 1° del mese, ma i dati valgono per il mese prima */}
        <p className="info small">
          Inserisci i valori del <strong>{snapshotDayLabel(month)}</strong>: lo snapshot vale
          per <strong>{monthLabel(month)}</strong>, il mese appena chiuso.
        </p>
        <p className="muted small" style={{ margin: 0 }}>
          {existing
            ? `${monthLabel(month)} è già salvato: stai modificando i suoi valori.`
            : previous
              ? `Valori precompilati da ${monthLabel(previous.month)}: cambia solo quelli diversi.`
              : 'Primo inserimento: compila tutti i valori.'}
        </p>
      </section>

      {/* --- Attivi --- */}
      <section className="card">
        <h2>Conto bancario</h2>
        <MoneyInput label="Saldo" value={form.bank} onChange={(v) => set('bank', v)}
          hint="Prima dell'addebito Amex (se è già passato, riaggiungilo al saldo)" />
      </section>

      <section className="card">
        <h2>Portafoglio titoli</h2>
        {form.securities.map((row) => (
          <MoneyInput key={row.id} label={row.name} value={row.value}
            onChange={(v) => setLine('securities', row.id, v)} />
        ))}
        {form.securities.length > 1 && (
          <div className="line-total">
            Totale <span className="num">{formatEuro(sumLines(draft.securities))}</span>
          </div>
        )}
        {form.securities[0]?.id === TOTAL_LINE_ID && (
          <p className="muted small">Puoi dividerlo per singolo ETF/titolo in Impostazioni.</p>
        )}
      </section>

      <section className="card">
        <h2>Orologi</h2>
        {watchesOpen ? (
          <>
            {form.watches.map((row) => (
              <MoneyInput key={row.id} label={row.name} value={row.value}
                hint="Valore stimato" onChange={(v) => setLine('watches', row.id, v)} />
            ))}
            {form.watches.length > 1 && (
              <div className="line-total">
                Totale <span className="num">{formatEuro(sumLines(draft.watches))}</span>
              </div>
            )}
          </>
        ) : (
          // Chiuso: il valore resta quello del mese prima, senza doverlo riscrivere
          <div className="collapsed-row">
            <div>
              <strong className="num">{formatEuro(sumLines(draft.watches))}</strong>
              <div className="muted small">{existing ? 'valore salvato' : 'come il mese prima'}</div>
            </div>
            <button onClick={() => setWatchesOpen(true)}>Modifica</button>
          </div>
        )}
      </section>

      <section className="card">
        <h2>Oro</h2>
        <div className="row">
          <MoneyInput label="Grammi" suffix="g" value={form.goldGrams} onChange={(v) => set('goldGrams', v)} />
          <MoneyInput label="Prezzo al grammo" suffix="€/g" value={form.goldPrice} onChange={(v) => set('goldPrice', v)} />
        </div>
        <div className="line-total">
          Valore <span className="num">{formatEuro(goldValue(draft))}</span>
        </div>
      </section>

      {/* --- Debiti --- */}
      <section className="card">
        <h2>Carta Amex</h2>
        <MoneyInput label="Importo addebitato" value={form.amex} onChange={(v) => set('amex', v)}
          hint="Quello che ti scalano oggi. Si sottrae dal patrimonio" />
      </section>

      {/* --- Flussi del mese --- */}
      <section className="card">
        <h2>Flussi del mese</h2>
        <MoneyInput label="Stipendio ricevuto" value={form.salary} onChange={(v) => set('salary', v)} />
        <MoneyInput label="Investito in ETF" value={form.invested} onChange={(v) => set('invested', v)} />
      </section>

      <section className="card">
        <div className="field">
          <label htmlFor="note">Nota (facoltativa)</label>
          <textarea id="note" rows={2} value={form.note} onChange={(e) => set('note', e.target.value)} />
        </div>
      </section>

      {/* --- Riepilogo + Salva (resta visibile in basso mentre scorri) --- */}
      <div className="save-bar">
        <div className="save-summary">
          <div className="muted small">
            <span className="nowrap">Attivi {formatEuro(totalAssets(draft), 0)}</span> ·{' '}
            <span className="nowrap">Debiti {formatEuro(totalLiabilities(draft), 0)}</span>
          </div>
          <div className="num">
            <strong>{formatEuro(netWorth(draft))}</strong>
            {change !== null && (
              <span className={'small ' + (change >= 0 ? 'positive' : 'negative')}>
                {' '}{formatEuroSigned(change, 0)}
              </span>
            )}
          </div>
        </div>
        <button className="primary" onClick={save} disabled={errors || saving}>
          {existing ? 'Salva modifiche' : 'Salva'}
        </button>
      </div>
    </main>
  )
}

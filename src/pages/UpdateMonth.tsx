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
import Pill from '../components/Pill'
import { db } from '../db/db'
import { amexOn, type AssetClass, type AssetLine, type MonthKey, type Snapshot } from '../db/types'
import { useAssetClasses, useSettings, useSnapshots } from '../hooks/useData'
import { netWorth, previousSnapshot, totalAssets, totalLiabilities } from '../lib/calc'
import { formatEuro, parseNumber, toInputString } from '../lib/format'
import { monthLabel, monthOf, monthToFill, snapshotDayLabel } from '../lib/months'

// ---------------------------------------------------------------------------
// Stato del form: tutti i valori sono TESTO (quello che scrivi), non numeri
// ---------------------------------------------------------------------------

/** I campi di un'asset class nel form. */
interface ClassField {
  classId: string
  name: string
  kind: AssetClass['kind']
  unit: string
  stable: boolean
  archived: boolean
  value: string // per 'value'
  quantity: string // per 'quantity'
  price: string // per 'quantity'
}

interface FormState {
  bank: string
  assets: ClassField[]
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

const round2 = (n: number) => Math.round(n * 100) / 100

/** Una riga del form per un'asset class, coi valori presi dalla riga salvata (se c'è). */
function classField(c: AssetClass, saved: AssetLine | undefined): ClassField {
  return {
    classId: c.id,
    name: c.name,
    kind: c.kind,
    unit: c.unit ?? '',
    stable: c.stable,
    archived: c.archived,
    value: toInputString(saved?.value ?? 0, true),
    quantity: toInputString(saved?.quantity ?? 0, true),
    price: toInputString(saved?.price ?? 0, true),
  }
}

function buildInitialForm(
  existing: Snapshot | undefined,
  previous: Snapshot | undefined,
  classes: AssetClass[],
  showAmex: boolean,
): FormState {
  const source = existing ?? previous // da dove prendere i valori
  const isEdit = existing !== undefined
  const saved = (id: string) => source?.assets.find((l) => l.classId === id)

  // Una sezione per ogni asset class attiva.
  // In modifica teniamo anche quelle poi archiviate che in quel mese avevano un valore,
  // così modificare un mese vecchio non le cancella.
  const assets = classes
    .filter((c) => !c.archived || (isEdit && saved(c.id)))
    .map((c) => classField(c, saved(c.id)))

  // righe salvate di asset class che non esistono più (per sicurezza: non perderle)
  if (isEdit) {
    for (const line of existing.assets) {
      if (!assets.some((a) => a.classId === line.classId)) {
        const kind = line.quantity !== undefined ? 'quantity' : 'value'
        assets.push(classField({ id: line.classId, name: line.name, kind, investment: false, stable: false, archived: true, order: 999 }, line))
      }
    }
  }

  return {
    bank: toInputString(source?.bank ?? 0, true),
    assets,
    // Amex rimosso: niente addebito (in modifica teniamo quello salvato)
    amex: toInputString(showAmex ? (source?.amex ?? 0) : (existing?.amex ?? 0), true),
    salary: toInputString(source?.salary ?? 0, true),
    invested: toInputString(source?.invested ?? 0, true),
    note: isEdit ? (existing.note ?? '') : '', // la nota non si copia dal mese prima
  }
}

/** Converte i campi di un'asset class in una riga da salvare. */
function fieldToLine(a: ClassField): AssetLine {
  if (a.kind === 'quantity') {
    const quantity = num(a.quantity)
    const price = num(a.price)
    return { classId: a.classId, name: a.name, quantity, price, value: round2(quantity * price) }
  }
  return { classId: a.classId, name: a.name, value: num(a.value) }
}

/** Converte il form in uno Snapshot da salvare. */
function formToSnapshot(month: MonthKey, f: FormState): Snapshot {
  return {
    month,
    bank: num(f.bank),
    assets: f.assets.map(fieldToLine),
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
    f.bank, f.amex, f.salary, f.invested,
    ...f.assets.flatMap((a) => (a.kind === 'quantity' ? [a.quantity, a.price] : [a.value])),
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
  const classes = useAssetClasses()
  const settings = useSettings()

  // dati ancora in caricamento
  if (!snapshots || !classes || !settings) return <main className="page" />

  const existing = snapshots.find((s) => s.month === month)
  const previous = previousSnapshot(snapshots, month)
  // campo Amex: se l'hai rimosso lo mostriamo solo modificando un mese che ha un addebito salvato
  const showAmex = amexOn(settings) || (existing?.amex ?? 0) !== 0

  return (
    // key={month}: se cambi mese, il form riparte da zero con i nuovi valori
    <MonthForm
      key={month}
      month={month}
      existing={existing}
      previous={previous}
      showAmex={showAmex}
      initial={buildInitialForm(existing, previous, classes, showAmex)}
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
  showAmex: boolean
  initial: FormState
}

function MonthForm({ month, existing, previous, showAmex, initial }: FormProps) {
  const navigate = useNavigate()
  const [form, setForm] = useState<FormState>(initial)
  const [saving, setSaving] = useState(false)
  // Asset class "a valore stabile" (es. orologi): la sezione parte CHIUSA se c'è già un valore,
  // così non devi riscriverlo ogni mese. Qui teniamo l'elenco di quelle aperte.
  const [open, setOpen] = useState<Set<string>>(
    () => new Set(initial.assets.filter((a) => !a.stable || num(a.value) === 0).map((a) => a.classId)),
  )

  /** Aggiorna un campo semplice, es. set('bank', '1.234') */
  function set(field: keyof Omit<FormState, 'assets'>, value: string) {
    setForm((f) => ({ ...f, [field]: value }))
  }

  /** Aggiorna un campo di un'asset class, es. setAsset('gold', 'price', '110') */
  function setAsset(classId: string, field: 'value' | 'quantity' | 'price', value: string) {
    setForm((f) => ({
      ...f,
      assets: f.assets.map((a) => (a.classId === classId ? { ...a, [field]: value } : a)),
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
        <p className="text-caption subtle" style={{ margin: 0 }}>
          {existing
            ? `${monthLabel(month)} è già salvato: stai modificando i suoi valori.`
            : previous
              ? `Valori precompilati da ${monthLabel(previous.month)}: cambia solo quelli diversi.`
              : 'Primo inserimento: compila tutti i valori.'}
        </p>
      </section>

      {/* --- Attivi --- */}
      <div className="form-section text-label">Attivi</div>
      <section className="card">
        <h2>Conto bancario</h2>
        <MoneyInput label="Saldo" value={form.bank} onChange={(v) => set('bank', v)}
          hint={showAmex ? "Prima dell'addebito Amex (se è già passato, riaggiungilo al saldo)" : undefined} />
      </section>

      {form.assets.map((a) => {
        const value = fieldToLine(a).value
        return (
          <section className="card" key={a.classId}>
            <h2>
              {a.name}
              {a.archived && <span className="text-caption subtle"> · archiviata</span>}
            </h2>
            {!open.has(a.classId) ? (
              // Chiusa: il valore resta quello del mese prima, senza doverlo riscrivere
              <div className="collapsed-row">
                <div>
                  <div className="text-amount num">{formatEuro(value)}</div>
                  <div className="text-caption subtle">{existing ? 'valore salvato' : 'come il mese prima'}</div>
                </div>
                <button onClick={() => setOpen((o) => new Set(o).add(a.classId))}>Modifica</button>
              </div>
            ) : a.kind === 'quantity' ? (
              <>
                <div className="row">
                  <MoneyInput label="Quantità" suffix={a.unit} value={a.quantity}
                    onChange={(v) => setAsset(a.classId, 'quantity', v)} />
                  <MoneyInput label={a.unit ? `Prezzo per ${a.unit}` : 'Prezzo unitario'}
                    suffix={a.unit ? `€/${a.unit}` : '€'} value={a.price}
                    onChange={(v) => setAsset(a.classId, 'price', v)} />
                </div>
                <div className="line-total">
                  <span className="text-body">Valore</span>
                  <span className="text-amount num">{formatEuro(value)}</span>
                </div>
              </>
            ) : (
              <MoneyInput label="Valore" value={a.value} hint={a.stable ? 'Valore stimato' : undefined}
                onChange={(v) => setAsset(a.classId, 'value', v)} />
            )}
          </section>
        )
      })}
      {form.assets.length === 0 && (
        <p className="text-caption subtle">Puoi aggiungere ETF, oro, orologi… come asset class in Impostazioni.</p>
      )}

      {/* --- Debiti (rimovibile dalle Impostazioni) --- */}
      {showAmex && <div className="form-section text-label">Debiti</div>}
      {showAmex && (
        <section className="card">
          <h2>Carta Amex</h2>
          <MoneyInput label="Importo addebitato" value={form.amex} onChange={(v) => set('amex', v)}
            hint="Quello che ti scalano oggi. Si sottrae dal patrimonio" />
        </section>
      )}

      {/* --- Flussi del mese --- */}
      <div className="form-section text-label">Flussi del mese</div>
      <section className="card">
        <h2>Entrate e investimenti</h2>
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
          <div className="text-label subtle">Patrimonio netto</div>
          <div className="save-total">
            <span className="text-amount num">{formatEuro(netWorth(draft))}</span>
            {change !== null && <Pill amount={change} />}
          </div>
          <div className="text-caption subtle num">
            <span className="nowrap">Attivi {formatEuro(totalAssets(draft))}</span>
            {showAmex && (
              <>
                {' · '}
                <span className="nowrap">Debiti {formatEuro(-totalLiabilities(draft))}</span>
              </>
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

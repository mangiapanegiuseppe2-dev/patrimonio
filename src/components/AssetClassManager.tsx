// Impostazioni → Asset class: aggiungi, rinomina, riordina, cambia tipo, archivia, elimina.
//
// Ogni asset class diventa una sezione del form "Aggiorna mese" e una fetta del grafico a torta.
// "Archivia" (quando vendi tutto): sparisce dal form ma resta nei mesi passati.
// "Colore nel grafico": una delle categorie del design system (ETF, Oro, Orologi...).
// "Elimina" è possibile solo se l'asset class non è mai stata usata in nessun mese.
import { useState, type FormEvent } from 'react'
import { db, newId } from '../db/db'
import type { AssetClass, Snapshot } from '../db/types'
import { CATEGORIES, categoryColor, categoryOf } from '../lib/categories'

interface Props {
  classes: AssetClass[] // già in ordine
  snapshots: Snapshot[]
}

export default function AssetClassManager({ classes, snapshots }: Props) {
  const [newName, setNewName] = useState('')
  const [newKind, setNewKind] = useState<AssetClass['kind']>('value')
  const active = classes.filter((c) => !c.archived)
  const archived = classes.filter((c) => c.archived)

  /** In quanti mesi è usata un'asset class (con un valore diverso da 0). */
  const usage = (id: string) =>
    snapshots.filter((s) => s.assets.some((l) => l.classId === id && (l.value !== 0 || l.quantity))).length

  async function add(e: FormEvent) {
    e.preventDefault() // evita che il form ricarichi la pagina
    const name = newName.trim()
    if (!name) return
    const order = Math.max(-1, ...classes.map((c) => c.order)) + 1 // in fondo all'elenco
    await db.assetClasses.add({
      id: newId(), name, kind: newKind, unit: newKind === 'quantity' ? '' : undefined,
      investment: false, stable: false, archived: false, order,
    })
    setNewName('')
    setNewKind('value')
  }

  const update = (c: AssetClass, changes: Partial<AssetClass>) => db.assetClasses.update(c.id, changes)

  /** Sposta su (-1) o giù (+1) scambiando la posizione con la vicina. */
  async function move(c: AssetClass, dir: -1 | 1) {
    const i = active.indexOf(c)
    const other = active[i + dir]
    if (!other) return
    await db.transaction('rw', db.assetClasses, async () => {
      await update(c, { order: other.order })
      await update(other, { order: c.order })
    })
  }

  async function remove(c: AssetClass) {
    if (window.confirm(`Eliminare "${c.name}"?`)) await db.assetClasses.delete(c.id)
  }

  return (
    <section className="card">
      <h2>Asset class</h2>
      <p className="text-caption subtle">
        Le voci del patrimonio oltre al conto: ognuna ha la sua sezione nel form del mese
        e la sua fetta nel grafico. Tocca una voce per le opzioni.
      </p>

      {active.map((c, i) => (
        <details key={c.id} className="class-item">
          <summary>
            <span className="class-name">
              <i className="dot" style={{ background: categoryColor(categoryOf(c)) }} />
              {c.name}
            </span>
            <span className="text-caption subtle">{describe(c)}</span>
          </summary>

          <div className="class-options">
            <div className="field">
              <label htmlFor={`name-${c.id}`}>Nome</label>
              <input id={`name-${c.id}`} defaultValue={c.name}
                onBlur={(e) => e.target.value.trim() && update(c, { name: e.target.value.trim() })} />
            </div>

            <div className="field">
              <label>Come si inserisce</label>
              <div className="segmented">
                <button className={c.kind === 'value' ? 'selected' : ''}
                  onClick={() => update(c, { kind: 'value' })}>Valore in €</button>
                <button className={c.kind === 'quantity' ? 'selected' : ''}
                  onClick={() => update(c, { kind: 'quantity', unit: c.unit ?? '' })}>Quantità × prezzo</button>
              </div>
            </div>

            {c.kind === 'quantity' && (
              <div className="field">
                <label htmlFor={`unit-${c.id}`}>Unità (facoltativa)</label>
                <input id={`unit-${c.id}`} defaultValue={c.unit} placeholder="es. g, quote, azioni"
                  onBlur={(e) => update(c, { unit: e.target.value.trim() })} />
              </div>
            )}

            <div className="field">
              <label>Colore nel grafico</label>
              <div className="swatches">
                {CATEGORIES.map((cat) => (
                  <button key={cat.value} type="button"
                    className={categoryOf(c) === cat.value ? 'selected' : ''}
                    aria-pressed={categoryOf(c) === cat.value}
                    onClick={() => update(c, { color: cat.value })}>
                    <i style={{ background: categoryColor(cat.value) }} />
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="check">
              <input type="checkbox" checked={c.investment}
                onChange={(e) => update(c, { investment: e.target.checked })} />
              <span>
                Investimento
                <span className="check-hint text-caption subtle">Conta nel "guadagno" (valore − versato)</span>
              </span>
            </label>
            <label className="check">
              <input type="checkbox" checked={c.stable}
                onChange={(e) => update(c, { stable: e.target.checked })} />
              <span>
                Valore stabile
                <span className="check-hint text-caption subtle">Nel form si riporta uguale, lo cambi con "Modifica"</span>
              </span>
            </label>

            <div className="button-row">
              <button onClick={() => move(c, -1)} disabled={i === 0} aria-label="Sposta su">↑</button>
              <button onClick={() => move(c, 1)} disabled={i === active.length - 1} aria-label="Sposta giù">↓</button>
              {usage(c.id) > 0 ? (
                <button onClick={() => update(c, { archived: true })}>Archivia</button>
              ) : (
                <button className="danger" onClick={() => remove(c)}>Elimina</button>
              )}
            </div>
            {usage(c.id) > 0 && (
              <p className="text-caption subtle" style={{ marginBottom: 0 }}>
                Usata in {usage(c.id) === 1 ? '1 mese' : `${usage(c.id)} mesi`}: se la vendi, archiviala
                (sparisce dal form, lo storico resta).
              </p>
            )}
          </div>
        </details>
      ))}

      {/* aggiungi */}
      <form onSubmit={add} className="class-add">
        <div className="item-row">
          <input value={newName} placeholder="es. Crypto, Fondo pensione" aria-label="Nuova asset class"
            onChange={(e) => setNewName(e.target.value)} />
          <button type="submit" className="primary" disabled={!newName.trim()}>Aggiungi</button>
        </div>
        {newName.trim() && (
          <div className="segmented">
            <button type="button" className={newKind === 'value' ? 'selected' : ''}
              onClick={() => setNewKind('value')}>Valore in €</button>
            <button type="button" className={newKind === 'quantity' ? 'selected' : ''}
              onClick={() => setNewKind('quantity')}>Quantità × prezzo</button>
          </div>
        )}
      </form>

      {/* archiviate: nascoste in un elenco apribile */}
      {archived.length > 0 && (
        <details className="archived">
          <summary className="text-caption subtle">Archiviate ({archived.length})</summary>
          {archived.map((c) => (
            <div key={c.id} className="item-row">
              <span className="subtle">{c.name}</span>
              <button onClick={() => update(c, { archived: false })}>Ripristina</button>
            </div>
          ))}
        </details>
      )}
    </section>
  )
}

/** Riassunto delle opzioni, es. "Quantità × prezzo (g) · investimento". */
function describe(c: AssetClass): string {
  const parts = [c.kind === 'quantity' ? `Quantità × prezzo${c.unit ? ` (${c.unit})` : ''}` : 'Valore in €']
  if (c.investment) parts.push('investimento')
  if (c.stable) parts.push('stabile')
  return parts.join(' · ')
}

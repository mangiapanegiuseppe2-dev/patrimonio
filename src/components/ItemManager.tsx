// Gestione di un elenco di titoli/ETF o di orologi: aggiungi, rinomina, archivia, ripristina.
// "Archivia" invece di "Elimina": quando vendi qualcosa sparisce dal form del mese,
// ma resta nei mesi passati (che hanno già il suo valore salvato).
import { useState, type FormEvent } from 'react'
import { db, newId } from '../db/db'
import type { Holding, Watch } from '../db/types'

interface Props {
  table: 'holdings' | 'watches' // in quale tabella del database salvare
  items: (Holding | Watch)[]
  title: string
  placeholder: string // esempio di nome nel campo "aggiungi"
  help?: string
}

export default function ItemManager({ table, items, title, placeholder, help }: Props) {
  const [newName, setNewName] = useState('')
  const active = items.filter((i) => !i.archived)
  const archived = items.filter((i) => i.archived)

  async function add(e: FormEvent) {
    e.preventDefault() // evita che il form ricarichi la pagina
    const name = newName.trim()
    if (!name) return
    await db[table].add({ id: newId(), name, archived: false })
    setNewName('')
  }

  async function rename(item: Holding | Watch, name: string) {
    const clean = name.trim()
    if (clean && clean !== item.name) await db[table].update(item.id, { name: clean })
  }

  async function setArchived(item: Holding | Watch, archived: boolean) {
    await db[table].update(item.id, { archived })
  }

  return (
    <section className="card">
      <h2>{title}</h2>
      {help && <p className="muted small">{help}</p>}

      {/* voci attive: il nome si modifica direttamente, si salva quando esci dal campo */}
      {active.map((item) => (
        <div key={item.id} className="item-row">
          <input
            defaultValue={item.name}
            aria-label="Nome"
            onBlur={(e) => rename(item, e.target.value)}
          />
          <button onClick={() => setArchived(item, true)}>Archivia</button>
        </div>
      ))}

      {/* aggiungi */}
      <form className="item-row" onSubmit={add}>
        <input value={newName} placeholder={placeholder} aria-label="Nuovo nome"
          onChange={(e) => setNewName(e.target.value)} />
        <button type="submit" className="primary" disabled={!newName.trim()}>Aggiungi</button>
      </form>

      {/* archiviati: nascosti in un elenco apribile */}
      {archived.length > 0 && (
        <details className="archived">
          <summary className="muted small">Archiviati ({archived.length})</summary>
          {archived.map((item) => (
            <div key={item.id} className="item-row">
              <span className="muted">{item.name}</span>
              <button onClick={() => setArchived(item, false)}>Ripristina</button>
            </div>
          ))}
        </details>
      )}
    </section>
  )
}

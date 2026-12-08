// Database locale (IndexedDB) gestito con Dexie.
// I dati restano SOLO sul dispositivo: niente server, niente account.
import Dexie, { type Table } from 'dexie'
import { DEFAULT_SETTINGS, type Holding, type Settings, type Snapshot, type Watch } from './types'
import { generateDemoData } from './demo'

/**
 * La modalità demo usa un database SEPARATO ("patrimonio-demo"),
 * così i dati di esempio non si mescolano mai con quelli veri.
 * La scelta è salvata in localStorage perché va letta PRIMA di aprire il database.
 */
const DEMO_KEY = 'patrimonio.demo'
const DEMO_DB_NAME = 'patrimonio-demo'

export function isDemoMode(): boolean {
  try {
    return localStorage.getItem(DEMO_KEY) === '1'
  } catch {
    return false
  }
}

/**
 * Attiva/disattiva la demo e ricarica la pagina per aprire l'altro database.
 * Quando la spegni, il database demo viene cancellato: la prossima volta
 * i dati di esempio ripartono "freschi" (allineati alla data di quel giorno).
 */
export async function setDemoMode(on: boolean) {
  try {
    if (on) localStorage.setItem(DEMO_KEY, '1')
    else localStorage.removeItem(DEMO_KEY)
  } catch {
    // localStorage non disponibile: ignoriamo
  }
  if (!on) {
    db.close()
    await Dexie.delete(DEMO_DB_NAME)
  }
  location.reload()
}

class PatrimonioDB extends Dexie {
  // "Table<Tipo, Chiave>": ogni tabella è come un elenco di oggetti con una chiave
  snapshots!: Table<Snapshot, string>
  holdings!: Table<Holding, string>
  watches!: Table<Watch, string>
  settings!: Table<Settings, string>

  constructor(name: string) {
    super(name)
    // Versione 1 dello schema. Qui si elencano solo le chiavi/indici, non tutti i campi.
    // Se un giorno cambi la struttura, aggiungi this.version(2).stores({...}) sotto.
    this.version(1).stores({
      snapshots: 'month', // chiave = "2026-11": un solo snapshot per mese
      holdings: 'id, name', // indice su "name" per poterli ordinare per nome
      watches: 'id, name',
      settings: 'id',
    })
  }
}

export const db = new PatrimonioDB(isDemoMode() ? DEMO_DB_NAME : 'patrimonio')

// "populate" scatta UNA volta sola, quando il database viene creato.
// Nel database demo lo riempiamo con i dati di esempio.
db.on('populate', (tx) => {
  if (db.name !== DEMO_DB_NAME) return
  const demo = generateDemoData()
  tx.table('snapshots').bulkAdd(demo.snapshots)
  tx.table('holdings').bulkAdd(demo.holdings)
  tx.table('watches').bulkAdd(demo.watches)
  tx.table('settings').add(demo.settings)
})

/** Salva solo alcune impostazioni, lasciando le altre come sono. */
export async function saveSettings(changes: Partial<Omit<Settings, 'id'>>) {
  const current = (await db.settings.get('main')) ?? DEFAULT_SETTINGS
  await db.settings.put({ ...current, ...changes })
}

/**
 * Chiede al browser di non cancellare mai i dati (utile soprattutto su iPhone).
 * Il browser può dire di no: per questo il backup JSON resta importante.
 */
export async function requestPersistentStorage(): Promise<boolean> {
  if (navigator.storage?.persist) {
    return navigator.storage.persist()
  }
  return false
}

/** Crea un id casuale per titoli e orologi. */
export function newId(): string {
  // crypto.randomUUID esiste solo su https/localhost: quando provi l'app dal telefono
  // via http://192.168.x.x non c'è, quindi usiamo un id "tempo + casuale".
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
}

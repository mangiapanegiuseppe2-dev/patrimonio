// Database locale (IndexedDB) gestito con Dexie.
// I dati restano SOLO sul dispositivo: niente server, niente account.
import Dexie, { type Table } from 'dexie'
import { DEFAULT_SETTINGS, type AssetClass, type LegacySnapshot, type Settings, type Snapshot } from './types'
import { generateDemoData } from './demo'
import { defaultAssetClasses, migrateLegacy } from './migrate'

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
  assetClasses!: Table<AssetClass, string>
  settings!: Table<Settings, string>

  constructor(name: string) {
    super(name)
    // Le "versioni" descrivono come è cambiata la struttura nel tempo.
    // Qui si elencano solo le chiavi/indici, non tutti i campi.
    // Dexie applica da solo le versioni mancanti quando apri l'app aggiornata.

    // v1: titoli, orologi e oro fissi
    this.version(1).stores({
      snapshots: 'month', // chiave = "2026-11": un solo snapshot per mese
      holdings: 'id, name',
      watches: 'id, name',
      settings: 'id',
    })

    // v2: asset class personalizzate. "upgrade" converte i dati già salvati.
    this.version(2)
      .stores({ assetClasses: 'id, order' })
      .upgrade(async (tx) => {
        const legacy = (await tx.table('snapshots').toArray()) as LegacySnapshot[]
        const holdings = await tx.table('holdings').toArray()
        const watches = await tx.table('watches').toArray()
        const { classes, snapshots } = migrateLegacy(legacy, holdings, watches)
        await tx.table('assetClasses').bulkAdd(classes)
        await tx.table('snapshots').bulkPut(snapshots)
      })

    // v3: le vecchie tabelle titoli/orologi non servono più (null = elimina)
    this.version(3).stores({ holdings: null, watches: null })
  }
}

export const db = new PatrimonioDB(isDemoMode() ? DEMO_DB_NAME : 'patrimonio')

// "populate" scatta UNA volta sola, quando il database viene creato.
// Nel database vero mettiamo le asset class iniziali (ETF, Orologi, Oro),
// nel database demo i dati di esempio.
db.on('populate', (tx) => {
  if (db.name !== DEMO_DB_NAME) {
    tx.table('assetClasses').bulkAdd(defaultAssetClasses())
    return
  }
  const demo = generateDemoData()
  tx.table('snapshots').bulkAdd(demo.snapshots)
  tx.table('assetClasses').bulkAdd(demo.classes)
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

/** Crea un id casuale (per le asset class). */
export function newId(): string {
  // crypto.randomUUID esiste solo su https/localhost: quando provi l'app dal telefono
  // via http://192.168.x.x non c'è, quindi usiamo un id "tempo + casuale".
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID()
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 10)
}

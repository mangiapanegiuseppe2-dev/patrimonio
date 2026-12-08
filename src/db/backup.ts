// Backup: esporta tutti i dati in un file JSON e li reimporta.
// Il file è leggibile anche a occhio (è testo), e contiene TUTTO:
// snapshot, titoli, orologi e impostazioni.
import { db, isDemoMode, saveSettings } from './db'
import type { Holding, Settings, Snapshot, Watch } from './types'

export interface Backup {
  app: 'patrimonio'
  version: 1
  exportedAt: string // data/ora dell'export (ISO)
  snapshots: Snapshot[]
  holdings: Holding[]
  watches: Watch[]
  settings: Settings[]
}

/** Raccoglie tutti i dati del database in un oggetto Backup. */
export async function createBackup(): Promise<Backup> {
  return {
    app: 'patrimonio',
    version: 1,
    exportedAt: new Date().toISOString(),
    snapshots: await db.snapshots.toArray(),
    holdings: await db.holdings.toArray(),
    watches: await db.watches.toArray(),
    settings: await db.settings.toArray(),
  }
}

/**
 * Esporta il backup come file.
 * Sul telefono apre il menu "Condividi" (da lì: "Salva in File", AirDrop, email...);
 * sul computer scarica direttamente il file.
 */
export async function exportBackup(): Promise<void> {
  const backup = await createBackup()
  const date = new Date().toISOString().slice(0, 10) // "2026-12-08"
  const name = `patrimonio-backup${isDemoMode() ? '-demo' : ''}-${date}.json`
  const file = new File([JSON.stringify(backup, null, 2)], name, { type: 'application/json' })

  const isPhone = window.matchMedia('(pointer: coarse)').matches
  if (isPhone && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: 'Backup Patrimonio' })
    } catch (err) {
      // l'utente ha chiuso il menu Condividi: non è un errore, ma non segniamo il backup come fatto
      if ((err as Error).name === 'AbortError') return
      throw err
    }
  } else {
    // download "classico": un link invisibile che clicchiamo da codice
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  await saveSettings({ lastBackupAt: Date.now() })
}

/**
 * Controlla che il contenuto di un file sia un backup valido.
 * Se qualcosa non va, lancia un errore con un messaggio in italiano.
 */
export function parseBackup(text: string): Backup {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('Il file non è un JSON valido.')
  }

  const b = data as Partial<Backup>
  if (b?.app !== 'patrimonio' || !Array.isArray(b.snapshots)) {
    throw new Error('Il file non sembra un backup di questa app.')
  }
  if (b.version !== 1) {
    throw new Error(`Versione del backup non supportata (${String(b.version)}).`)
  }
  for (const s of b.snapshots) {
    if (typeof s?.month !== 'string' || !/^\d{4}-\d{2}$/.test(s.month) || typeof s.bank !== 'number') {
      throw new Error('Il backup contiene uno snapshot non valido.')
    }
  }
  return {
    app: 'patrimonio',
    version: 1,
    exportedAt: b.exportedAt ?? '',
    snapshots: b.snapshots,
    holdings: b.holdings ?? [],
    watches: b.watches ?? [],
    settings: b.settings ?? [],
  }
}

/**
 * SOSTITUISCE tutti i dati attuali con quelli del backup.
 * Tutto avviene in una "transazione": o va a buon fine tutto, o non cambia niente.
 */
export async function restoreBackup(backup: Backup): Promise<void> {
  await db.transaction('rw', [db.snapshots, db.holdings, db.watches, db.settings], async () => {
    await Promise.all([db.snapshots.clear(), db.holdings.clear(), db.watches.clear(), db.settings.clear()])
    await db.snapshots.bulkPut(backup.snapshots)
    await db.holdings.bulkPut(backup.holdings)
    await db.watches.bulkPut(backup.watches)
    await db.settings.bulkPut(backup.settings)
  })
}

// Backup: esporta tutti i dati in un file JSON e li reimporta.
// Il file è leggibile anche a occhio (è testo), e contiene TUTTO:
// snapshot, asset class e impostazioni.
// I backup della versione 1 (titoli/orologi/oro fissi) vengono convertiti all'import.
import { db, isDemoMode, saveSettings } from './db'
import { migrateLegacy } from './migrate'
import type { AssetClass, LegacyItem, LegacySnapshot, Settings, Snapshot } from './types'

export interface Backup {
  app: 'patrimonio'
  version: 2
  exportedAt: string // data/ora dell'export (ISO)
  snapshots: Snapshot[]
  assetClasses: AssetClass[]
  settings: Settings[]
}

/** Raccoglie tutti i dati del database in un oggetto Backup. */
export async function createBackup(): Promise<Backup> {
  return {
    app: 'patrimonio',
    version: 2,
    exportedAt: new Date().toISOString(),
    snapshots: await db.snapshots.toArray(),
    assetClasses: await db.assetClasses.toArray(),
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

  const b = data as Record<string, unknown> & { snapshots?: unknown[] }
  if (b?.app !== 'patrimonio' || !Array.isArray(b.snapshots)) {
    throw new Error('Il file non sembra un backup di questa app.')
  }
  if (b.version !== 1 && b.version !== 2) {
    throw new Error(`Versione del backup non supportata (${String(b.version)}).`)
  }
  for (const s of b.snapshots as Partial<Snapshot>[]) {
    if (typeof s?.month !== 'string' || !/^\d{4}-\d{2}$/.test(s.month) || typeof s.bank !== 'number') {
      throw new Error('Il backup contiene uno snapshot non valido.')
    }
  }
  const settings = (b.settings as Settings[] | undefined) ?? []

  // backup vecchio: convertiamo titoli/orologi/oro in asset class
  if (b.version === 1) {
    const { classes, snapshots } = migrateLegacy(
      b.snapshots as LegacySnapshot[],
      (b.holdings as LegacyItem[] | undefined) ?? [],
      (b.watches as LegacyItem[] | undefined) ?? [],
    )
    return { app: 'patrimonio', version: 2, exportedAt: String(b.exportedAt ?? ''), snapshots, assetClasses: classes, settings }
  }

  const snapshots = b.snapshots as Snapshot[]
  if (!snapshots.every((s) => Array.isArray(s.assets)) || !Array.isArray(b.assetClasses)) {
    throw new Error('Il backup contiene uno snapshot non valido.')
  }
  return {
    app: 'patrimonio',
    version: 2,
    exportedAt: String(b.exportedAt ?? ''),
    snapshots,
    assetClasses: b.assetClasses as AssetClass[],
    settings,
  }
}

/**
 * SOSTITUISCE tutti i dati attuali con quelli del backup.
 * Tutto avviene in una "transazione": o va a buon fine tutto, o non cambia niente.
 */
export async function restoreBackup(backup: Backup): Promise<void> {
  await db.transaction('rw', [db.snapshots, db.assetClasses, db.settings], async () => {
    await Promise.all([db.snapshots.clear(), db.assetClasses.clear(), db.settings.clear()])
    await db.snapshots.bulkPut(backup.snapshots)
    await db.assetClasses.bulkPut(backup.assetClasses)
    await db.settings.bulkPut(backup.settings)
  })
}

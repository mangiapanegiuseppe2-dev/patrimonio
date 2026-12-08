// "Hook" per leggere i dati dal database dentro i componenti.
// useLiveQuery (di Dexie) rilegge AUTOMATICAMENTE quando i dati cambiano:
// salvi uno snapshot e la dashboard si aggiorna da sola.
// Mentre il database sta ancora caricando, restituisce undefined.
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db/db'
import { DEFAULT_SETTINGS } from '../db/types'

/** Tutti gli snapshot, ordinati dal più vecchio al più recente. */
export function useSnapshots() {
  return useLiveQuery(() => db.snapshots.orderBy('month').toArray(), [])
}

/** Titoli/ETF (anche archiviati), in ordine di nome. */
export function useHoldings() {
  return useLiveQuery(() => db.holdings.orderBy('name').toArray(), [])
}

/** Orologi (anche archiviati), in ordine di nome. */
export function useWatches() {
  return useLiveQuery(() => db.watches.orderBy('name').toArray(), [])
}

/** Impostazioni (se non ancora salvate, quelle predefinite). */
export function useSettings() {
  return useLiveQuery(async () => (await db.settings.get('main')) ?? DEFAULT_SETTINGS, [])
}

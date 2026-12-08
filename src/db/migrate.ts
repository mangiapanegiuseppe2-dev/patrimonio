// Conversione dal formato vecchio (v1: titoli + orologi + oro fissi)
// al formato nuovo (v2: asset class personalizzate).
// Usata sia all'aggiornamento del database sul telefono, sia quando importi un backup vecchio.
//
// Regole:
// - titoli: ogni titolo diventa un'asset class "investimento"; il campo unico "Valore totale"
//   diventa l'asset class "ETF e titoli"
// - orologi: un'unica asset class "Orologi" (valore stabile) con la somma degli orologi
// - oro: asset class "Oro" a quantità (g × €/g)
import type { AssetClass, AssetLine, LegacyItem, LegacySnapshot, Snapshot } from './types'

const round2 = (n: number) => Math.round(n * 100) / 100

export function migrateLegacy(
  legacySnapshots: LegacySnapshot[],
  holdings: LegacyItem[],
  _watches: LegacyItem[], // non serve: gli orologi diventano un'unica asset class
): { classes: AssetClass[]; snapshots: Snapshot[] } {
  const classes: AssetClass[] = []
  const add = (c: Omit<AssetClass, 'order'>) => classes.push({ ...c, order: classes.length })

  // --- titoli: una classe per ogni riga/titolo mai usato ---
  const securityIds = new Map<string, string>() // id riga vecchia → id asset class
  const seen = new Set<string>()
  const securityLines = legacySnapshots.flatMap((s) => s.securities ?? [])
  for (const line of [...holdings.map((h) => ({ id: h.id, name: h.name })), ...securityLines]) {
    if (seen.has(line.id)) continue
    seen.add(line.id)
    const isTotal = line.id === 'totale'
    const holding = holdings.find((h) => h.id === line.id)
    const classId = isTotal ? 'etf' : line.id
    securityIds.set(line.id, classId)
    add({
      id: classId,
      name: isTotal ? 'ETF e titoli' : (holding?.name ?? line.name),
      kind: 'value',
      investment: true,
      stable: false,
      archived: holding?.archived ?? false,
    })
  }
  if (classes.length === 0) {
    add({ id: 'etf', name: 'ETF e titoli', kind: 'value', investment: true, stable: false, archived: false })
  }

  // --- orologi (somma di tutti gli orologi) e oro: create sempre ---
  add({ id: 'watches', name: 'Orologi', kind: 'value', investment: false, stable: true, archived: false })
  add({ id: 'gold', name: 'Oro', kind: 'quantity', unit: 'g', investment: false, stable: false, archived: false })

  // --- snapshot ---
  const snapshots: Snapshot[] = legacySnapshots.map((s) => {
    const assets: AssetLine[] = []
    for (const line of s.securities ?? []) {
      const classId = securityIds.get(line.id)!
      const name = classes.find((c) => c.id === classId)!.name
      assets.push({ classId, name, value: line.value })
    }
    if (s.watches?.length) {
      assets.push({ classId: 'watches', name: 'Orologi', value: round2(s.watches.reduce((t, w) => t + w.value, 0)) })
    }
    if (s.goldGrams || s.goldPricePerGram) {
      assets.push({
        classId: 'gold',
        name: 'Oro',
        quantity: s.goldGrams,
        price: s.goldPricePerGram,
        value: round2(s.goldGrams * s.goldPricePerGram),
      })
    }
    return {
      month: s.month,
      bank: s.bank,
      assets,
      amex: s.amex ?? 0,
      salary: s.salary ?? 0,
      invested: s.invested ?? 0,
      ...(s.note ? { note: s.note } : {}),
      updatedAt: s.updatedAt ?? Date.now(),
    }
  })

  return { classes, snapshots }
}

/** Asset class iniziali per un database nuovo (stesse voci di prima). */
export function defaultAssetClasses(): AssetClass[] {
  return migrateLegacy([], [], []).classes
}

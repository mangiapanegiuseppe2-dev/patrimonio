// Test dei dati di esempio e della lettura dei backup.  npm test
import { describe, expect, it } from 'vitest'
import { generateDemoData } from './demo'
import { parseBackup } from './backup'
import { monthToFill } from '../lib/months'
import { netWorth } from '../lib/calc'

describe('dati di esempio', () => {
  const demo = generateDemoData()

  it('24 mesi consecutivi che finiscono col mese appena chiuso', () => {
    expect(demo.snapshots).toHaveLength(24)
    expect(demo.snapshots.at(-1)!.month).toBe(monthToFill())
  })

  it('valori sensati (patrimonio positivo, conto mai negativo)', () => {
    for (const s of demo.snapshots) {
      expect(netWorth(s)).toBeGreaterThan(0)
      expect(s.bank).toBeGreaterThan(0)
    }
  })

  it('sono sempre gli stessi a ogni generazione', () => {
    const again = generateDemoData()
    expect(again.snapshots.map((s) => s.bank)).toEqual(demo.snapshots.map((s) => s.bank))
  })
})

describe('lettura backup', () => {
  const demo3 = generateDemoData(3)
  const valid = {
    app: 'patrimonio', version: 2, exportedAt: '2026-12-01T10:00:00Z',
    snapshots: demo3.snapshots, assetClasses: demo3.classes, settings: [],
  }

  it('accetta un backup valido', () => {
    expect(parseBackup(JSON.stringify(valid)).snapshots).toHaveLength(3)
  })

  it('converte un backup della versione 1 (titoli/orologi/oro)', () => {
    const v1 = {
      app: 'patrimonio', version: 1, exportedAt: '', holdings: [], watches: [], settings: [],
      snapshots: [{
        month: '2026-11', bank: 1000, securities: [{ id: 'totale', name: 'Valore totale', value: 2000 }],
        watches: [{ id: 'totale', name: 'Valore totale', value: 11000 }], goldGrams: 20, goldPricePerGram: 100,
        amex: 500, salary: 0, invested: 0, updatedAt: 0,
      }],
    }
    const b = parseBackup(JSON.stringify(v1))
    expect(b.version).toBe(2)
    expect(b.assetClasses.map((c) => c.name)).toEqual(['ETF e titoli', 'Orologi', 'Oro'])
    expect(netWorth(b.snapshots[0])).toBe(1000 + 2000 + 11000 + 2000 - 500)
  })

  it('rifiuta file sbagliati con un messaggio chiaro', () => {
    expect(() => parseBackup('non json')).toThrow('JSON valido')
    expect(() => parseBackup('{"ciao":1}')).toThrow('backup di questa app')
    expect(() => parseBackup(JSON.stringify({ ...valid, version: 9 }))).toThrow('Versione')
    const bad = { ...valid, snapshots: [{ month: 'novembre', bank: 1 }] }
    expect(() => parseBackup(JSON.stringify(bad))).toThrow('snapshot non valido')
  })
})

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
  const valid = {
    app: 'patrimonio', version: 1, exportedAt: '2026-12-01T10:00:00Z',
    snapshots: generateDemoData(3).snapshots, holdings: [], watches: [], settings: [],
  }

  it('accetta un backup valido', () => {
    expect(parseBackup(JSON.stringify(valid)).snapshots).toHaveLength(3)
  })

  it('rifiuta file sbagliati con un messaggio chiaro', () => {
    expect(() => parseBackup('non json')).toThrow('JSON valido')
    expect(() => parseBackup('{"ciao":1}')).toThrow('backup di questa app')
    expect(() => parseBackup(JSON.stringify({ ...valid, version: 9 }))).toThrow('Versione')
    const bad = { ...valid, snapshots: [{ month: 'novembre', bank: 1 }] }
    expect(() => parseBackup(JSON.stringify(bad))).toThrow('snapshot non valido')
  })
})

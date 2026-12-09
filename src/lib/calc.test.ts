// Test dei calcoli e della formattazione. Si eseguono con:  npm test
// Ogni "it(...)" è un controllo: se un numero non torna, il test lo segnala.
import { describe, expect, it } from 'vitest'
import type { LegacySnapshot, Snapshot } from '../db/types'
import { defaultAssetClasses, migrateLegacy } from '../db/migrate'
import {
  allocation, averageAmex, averageMonthlyGrowth, buildSeries, monthlyGrowth, changeFromPrevious, changeYearToDate,
  cumulativeInvested, etfPerformance, missingMonths, netWorth, savingsRate,
} from './calc'
import { formatEuro, formatEuroSigned, formatPercent, formatPercentSigned, parseNumber, toInputString } from './format'
import { addMonths, monthLabel, monthToFill, snapshotDayLabel } from './months'

/** Crea uno snapshot di prova: parte da valori base e sovrascrive quelli indicati. */
function snap(month: string, over: Partial<Snapshot> = {}): Snapshot {
  return {
    month,
    bank: 10000,
    assets: [
      { classId: 'etf', name: 'ETF e titoli', value: 20000 },
      { classId: 'watches', name: 'Orologi', value: 5000 },
      { classId: 'gold', name: 'Oro', quantity: 10, price: 100, value: 1000 },
    ],
    amex: 1000,
    salary: 2500,
    invested: 500,
    updatedAt: 0,
    ...over,
  }
}

describe('formattazione italiana', () => {
  it('formatta gli euro con punto delle migliaia e virgola decimale', () => {
    expect(formatEuro(184250)).toBe('€ 184.250')
    expect(formatEuro(1234.56, 2)).toBe('€ 1.234,56')
    expect(formatEuro(1234567.8, 2)).toBe('€ 1.234.567,80')
    expect(formatEuro(0)).toBe('€ 0')
    expect(formatEuro(-981)).toBe('\u2212€ 981') // meno tipografico
    expect(formatEuroSigned(1475)).toBe('+€ 1.475')
    expect(formatEuroSigned(0.2)).toBe('€ 0') // niente "+" se arrotondato è zero
    expect(formatPercent(0.1234)).toBe('12,3%')
    expect(formatPercentSigned(0.019)).toBe('+1,9%')
    expect(formatPercentSigned(-0.004)).toBe('\u22120,4%')
  })

  it('legge gli importi scritti in vari modi', () => {
    expect(parseNumber('1.234,56')).toBe(1234.56)
    expect(parseNumber('1234,56')).toBe(1234.56)
    expect(parseNumber('1234.56')).toBe(1234.56)
    expect(parseNumber('1.234')).toBe(1234)
    expect(parseNumber('78.4')).toBe(78.4)
    expect(parseNumber('€ 2.500')).toBe(2500)
    expect(parseNumber('')).toBeNull()
    expect(parseNumber('abc')).toBeNull()
    expect(parseNumber('\u2212200')).toBe(-200)
    expect(toInputString(-1500)).toBe('-1.500') // nei campi resta il trattino
  })
})

describe('mesi', () => {
  it('il 1° dicembre si compila novembre', () => {
    expect(monthToFill(new Date(2026, 11, 1))).toBe('2026-11')
    expect(monthToFill(new Date(2027, 0, 1))).toBe('2026-12')
  })
  it('somma e sottrae mesi a cavallo dell\'anno', () => {
    expect(addMonths('2026-01', -1)).toBe('2025-12')
    expect(addMonths('2026-12', 1)).toBe('2027-01')
    expect(monthLabel('2026-11')).toBe('Novembre 2026')
    expect(snapshotDayLabel('2026-12')).toBe('1° gennaio 2027')
    expect(snapshotDayLabel('2026-11', false)).toBe('1° dicembre')
  })
})

const classes = defaultAssetClasses() // ETF e titoli (investimento), Orologi, Oro

describe('calcoli su uno snapshot', () => {
  it('patrimonio netto = attivi − debiti', () => {
    // 10.000 conto + 20.000 titoli + 5.000 orologi + 1.000 oro − 1.000 Amex
    expect(netWorth(snap('2026-01'))).toBe(35000)
  })
  it('tasso di risparmio = investito / stipendio', () => {
    expect(savingsRate(snap('2026-01'))).toBe(0.2)
    expect(savingsRate(snap('2026-01', { salary: 0 }))).toBeNull()
  })
  it('allocazione: la liquidità è al netto dell\'Amex', () => {
    const cash = allocation(snap('2026-01'), classes).find((s) => s.key === 'cash')!
    expect(cash.value).toBe(9000) // 10.000 conto − 1.000 Amex
  })
  it('allocazione: le quote sommano a 1', () => {
    const total = allocation(snap('2026-01'), classes).reduce((t, s) => t + s.share, 0)
    expect(total).toBeCloseTo(1)
  })
  it('allocazione: una fetta per asset class, nell\'ordine delle impostazioni', () => {
    const keys = allocation(snap('2026-01'), classes).map((s) => s.key)
    expect(keys).toEqual(['cash', 'etf', 'watches', 'gold'])
  })
})

describe('calcoli sullo storico', () => {
  const history = [
    snap('2025-12', { bank: 9000 }), // netto 34.000
    snap('2026-01', { bank: 10000 }), // netto 35.000
    snap('2026-03', { bank: 12000 }), // netto 37.000 (febbraio manca)
  ]

  it('variazione dal mese precedente (anche se un mese manca)', () => {
    const c = changeFromPrevious(history, '2026-03')!
    expect(c.amount).toBe(2000)
    expect(c.fromMonth).toBe('2026-01')
    expect(changeFromPrevious(history, '2025-12')).toBeNull()
  })

  it('variazione da inizio anno parte da dicembre dell\'anno prima', () => {
    const c = changeYearToDate(history, '2026-03')!
    expect(c.amount).toBe(3000)
    expect(c.fromMonth).toBe('2025-12')
  })

  it('senza dicembre precedente usa il primo mese dell\'anno', () => {
    const c = changeYearToDate(history.slice(1), '2026-03')!
    expect(c.fromMonth).toBe('2026-01')
  })

  it('versato ETF = capitale iniziale + investimenti mensili', () => {
    expect(cumulativeInvested(history, '2026-01', 15000)).toBe(16000)
    const perf = etfPerformance(history, '2026-03', 15000, ['etf'])!
    expect(perf.invested).toBe(16500)
    expect(perf.gain).toBe(3500) // 20.000 di valore − 16.500 versati
    expect(perf.gainPct).toBeCloseTo(3500 / 16500)
  })

  it('trova i mesi mancanti', () => {
    expect(missingMonths(history, '2026-04')).toEqual(['2026-02', '2026-04'])
  })

  it('la serie per i grafici è ordinata e cumula il versato', () => {
    const rows = buildSeries([...history].reverse(), 15000, ['etf'])
    expect(rows.map((r) => r.month)).toEqual(['2025-12', '2026-01', '2026-03'])
    expect(rows.map((r) => r.cumulativeInvested)).toEqual([15500, 16000, 16500])
    expect(rows[0].investments).toBe(20000)
  })

  it('crescita mese su mese e media composta', () => {
    const rows = buildSeries(history, 0) // netto: 34.000 → 35.000 → 37.000
    const g = monthlyGrowth(rows)
    expect(g.map((r) => r.month)).toEqual(['2026-01', '2026-03'])
    expect(g[0].pct).toBeCloseTo(1000 / 34000)
    // tasso costante che in 2 passi porta da 34.000 a 37.000
    expect(averageMonthlyGrowth(rows)).toBeCloseTo(Math.sqrt(37000 / 34000) - 1)
  })

  it('media Amex solo sui mesi con addebito', () => {
    const rows = buildSeries([snap('2026-01', { amex: 0 }), snap('2026-02', { amex: 600 }), snap('2026-03', { amex: 1000 })], 0)
    expect(averageAmex(rows)).toBe(800)
    expect(averageAmex(buildSeries([snap('2026-01', { amex: 0 })], 0))).toBeNull()
  })
})

describe('conversione dal formato vecchio', () => {
  const legacy: LegacySnapshot = {
    month: '2026-11', bank: 10000,
    securities: [{ id: 'totale', name: 'Valore totale', value: 20000 }],
    watches: [{ id: 'w1', name: 'Rolex', value: 3000 }, { id: 'w2', name: 'Omega', value: 2000 }],
    goldGrams: 10, goldPricePerGram: 100,
    amex: 1000, salary: 2500, invested: 500, updatedAt: 0,
  }

  it('titoli, orologi e oro diventano asset class, patrimonio invariato', () => {
    const { classes: cls, snapshots } = migrateLegacy([legacy], [], [])
    expect(cls.map((c) => c.id)).toEqual(['etf', 'watches', 'gold'])
    expect(cls.find((c) => c.id === 'etf')!.investment).toBe(true)
    expect(cls.find((c) => c.id === 'watches')!.stable).toBe(true)
    const s = snapshots[0]
    expect(s.assets.find((l) => l.classId === 'watches')!.value).toBe(5000)
    expect(s.assets.find((l) => l.classId === 'gold')).toMatchObject({ quantity: 10, price: 100, value: 1000 })
    expect(netWorth(s)).toBe(35000) // 10.000 + 20.000 + 5.000 + 1.000 − 1.000
  })

  it('i titoli separati diventano asset class separate', () => {
    const multi = {
      ...legacy,
      securities: [{ id: 'h1', name: 'VWCE', value: 15000 }, { id: 'h2', name: 'Bond', value: 5000 }],
    }
    const { classes: cls, snapshots } = migrateLegacy([multi], [{ id: 'h1', name: 'VWCE', archived: false }], [])
    expect(cls.map((c) => c.name)).toEqual(['VWCE', 'Bond', 'Orologi', 'Oro'])
    expect(etfPerformance(snapshots, '2026-11', 19500, ['h1', 'h2'])!.gain).toBe(0)
  })
})

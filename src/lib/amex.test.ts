import { describe, expect, it } from 'vitest'
import { balanceAfterCharge, cashOutlook, pendingStatements, projectCash, statement, statementLabel, statementOf } from './amex'

describe('estratti conto Amex', () => {
  it('spese dal 3 al 2 del mese dopo nello stesso estratto', () => {
    expect(statementOf('2026-11-03')).toBe('2026-11')
    expect(statementOf('2026-12-02')).toBe('2026-11')
    expect(statementOf('2026-12-03')).toBe('2026-12')
    expect(statementOf('2027-01-01')).toBe('2026-12')
  })

  it('addebito l\'ultimo giorno del mese in cui si chiude', () => {
    const s = statement('2026-10') // 3 ott – 3 nov
    expect(statementLabel(s)).toBe('3 ott – 3 nov')
    expect(s.charge).toBe('2026-11-30')
    expect(statement('2026-11').charge).toBe('2026-12-31')
    expect(statement('2027-01').charge).toBe('2027-02-28')
    expect(statement('2026-12').charge).toBe('2027-01-31') // a cavallo d'anno
  })

  it('estratti da pagare: chiuso + in corso dopo il 3, solo in corso prima del 3', () => {
    expect(pendingStatements('2026-12-24').map((s) => s.start)).toEqual(['2026-11', '2026-12'])
    expect(pendingStatements('2026-12-31').map((s) => s.start)).toEqual(['2026-11', '2026-12']) // giorno dell'addebito
    expect(pendingStatements('2027-01-02').map((s) => s.start)).toEqual(['2026-12'])
  })
})

describe('proiezione della liquidità', () => {
  const base = { salary: 1800, salaryDay: 27, amex: { '2026-11': 1200, '2026-12': 900 } }

  it('stipendio prima dell\'addebito, poi l\'addebito, mese per mese', () => {
    const ev = projectCash({ ...base, date: '2026-12-24', bank: 5000, until: '2027-01-31' })
    expect(ev.map((e) => [e.date, e.kind, e.balance])).toEqual([
      ['2026-12-24', 'start', 5000],
      ['2026-12-27', 'salary', 6800],
      ['2026-12-31', 'amex', 5600],
      ['2027-01-27', 'salary', 7400],
      ['2027-01-31', 'amex', 6500],
    ])
    expect(balanceAfterCharge(ev, statement('2026-11'))).toBe(5600)
    expect(balanceAfterCharge(ev, statement('2026-12'))).toBe(6500)
  })

  it('stipendio già nel saldo: non viene contato di nuovo', () => {
    const ev = projectCash({ ...base, date: '2026-12-27', bank: 5000, salaryReceived: true, until: '2026-12-31' })
    expect(ev.map((e) => e.kind)).toEqual(['start', 'amex'])
    expect(ev.at(-1)!.balance).toBe(3800)
  })

  it('saldo inserito prima dello stipendio: lo stipendio conta anche dopo il giorno di arrivo', () => {
    for (const today of ['2026-12-24', '2026-12-27', '2026-12-29']) {
      const { after } = cashOutlook({ ...base, date: '2026-12-24', bank: 5000 }, today)
      expect(after.map((a) => a.balance)).toEqual([5600, 6500])
    }
  })

  it('lo stipendio si conta in automatico qualunque giorno sia', () => {
    for (const day of ['2026-12-10', '2026-12-27', '2026-12-29', '2026-12-31']) {
      const { after } = cashOutlook({ ...base, date: day, bank: 5000 }, day)
      expect(after.map((a) => a.balance)).toEqual([5600, 6500])
    }
  })

  it('estratti senza importo contano 0; stipendio il 31 in un mese corto → ultimo giorno', () => {
    const ev = projectCash({ date: '2027-02-10', bank: 1000, salary: 1800, salaryDay: 31, amex: {}, until: '2027-02-28' })
    expect(ev.map((e) => [e.date, e.kind, e.balance])).toEqual([
      ['2027-02-10', 'start', 1000],
      ['2027-02-28', 'salary', 2800],
      ['2027-02-28', 'amex', 2800],
    ])
  })
})

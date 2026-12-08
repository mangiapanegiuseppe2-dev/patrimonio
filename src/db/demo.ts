// Dati di esempio: 24 mesi inventati ma realistici, per vedere subito i grafici.
// Vengono scritti SOLO nel database demo ("patrimonio-demo"), mai in quello vero.
// I numeri "casuali" sono sempre gli stessi (generatore con seme fisso).
import type { Holding, Settings, Snapshot, Watch } from './types'
import { round2 } from '../lib/format'
import { addMonths, monthToFill, parseMonthKey } from '../lib/months'

/** Generatore di numeri pseudo-casuali tra 0 e 1, ripetibile (stesso seme = stessi numeri). */
function seededRandom(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

export interface DemoData {
  snapshots: Snapshot[]
  holdings: Holding[]
  watches: Watch[]
  settings: Settings
}

export function generateDemoData(months = 24): DemoData {
  const rand = seededRandom(42)
  const between = (min: number, max: number) => min + rand() * (max - min)

  const holdings: Holding[] = [
    { id: 'demo-world', name: 'ETF Azionario Mondo', archived: false },
    { id: 'demo-em', name: 'ETF Mercati Emergenti', archived: false },
    { id: 'demo-bond', name: 'ETF Obbligazionario', archived: false },
  ]
  const watches: Watch[] = [
    { id: 'demo-w1', name: 'Orologio subacqueo', archived: false },
    { id: 'demo-w2', name: 'Cronografo', archived: false },
  ]
  // quota dell'investimento mensile che va su ogni ETF
  const split = { 'demo-world': 0.7, 'demo-em': 0.15, 'demo-bond': 0.15 }

  // valori di partenza
  const values: Record<string, number> = { 'demo-world': 14000, 'demo-em': 2500, 'demo-bond': 3000 }
  let bank = 8000
  let goldPrice = 72
  let watch1 = 4200
  let watch2 = 0

  const last = monthToFill() // ultimo mese = il mese appena chiuso
  const snapshots: Snapshot[] = []

  for (let i = 0; i < months; i++) {
    const month = addMonths(last, i - (months - 1))
    const { month: m } = parseMonthKey(month)

    // flussi: stipendio, con tredicesima a dicembre
    const salary = m === 12 ? 5200 : 2600
    const invested = Math.round(between(450, 800) / 50) * 50

    // mercato: rendimento mensile medio ~0,6% con oscillazioni
    for (const h of holdings) {
      const ret = h.id === 'demo-bond' ? between(-0.01, 0.012) : between(-0.035, 0.045)
      values[h.id] = values[h.id] * (1 + ret) + invested * split[h.id as keyof typeof split]
    }

    // conto: entra lo stipendio, escono spese e investimento
    bank += salary - invested - between(1500, 2300)
    goldPrice *= 1 + between(-0.02, 0.035)
    watch1 *= 1 + between(-0.005, 0.01)
    if (i === 10) watch2 = 1800 // a un certo punto compri un secondo orologio
    else if (watch2) watch2 *= 1 + between(-0.01, 0.005)

    snapshots.push({
      month,
      bank: round2(bank),
      securities: holdings.map((h) => ({ id: h.id, name: h.name, value: round2(values[h.id]) })),
      watches: [
        { id: 'demo-w1', name: watches[0].name, value: Math.round(watch1 / 10) * 10 },
        ...(watch2 ? [{ id: 'demo-w2', name: watches[1].name, value: Math.round(watch2 / 10) * 10 }] : []),
      ],
      goldGrams: i < 12 ? 40 : 50, // dopo un anno compri altri 10 g
      goldPricePerGram: round2(goldPrice),
      amex: Math.round(between(350, 1500)),
      salary,
      invested,
      updatedAt: Date.now(),
    })
  }

  // nota su un mese, per vedere come appare
  snapshots[snapshots.length - 2].note = 'Esempio di nota: spesa straordinaria per la macchina.'

  return { snapshots, holdings, watches, settings: { id: 'main', initialInvested: 16000 } }
}

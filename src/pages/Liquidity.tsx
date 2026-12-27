// Liquidità: quanto resterà sul conto dopo gli addebiti Amex, e simulazione di una spesa.
//
// - In "Saldi di oggi" inserisci il saldo del conto e gli estratti Amex ancora da pagare
//   (quello chiuso e quello in corso): si salvano da soli.
// - In alto vedi il saldo previsto dopo ogni addebito, già con lo stipendio stimato.
// - "Simula una spesa": scegli in quale estratto conto finirebbe e quanto costa,
//   e vedi il saldo dopo l'addebito di quell'estratto.
// Conta SOLO la liquidità (conto corrente), non gli investimenti.
import { useState } from 'react'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { axisProps, CHART_HEIGHT, ChartCard, useChartColors, yScale } from '../components/charts/common'
import MoneyInput from '../components/MoneyInput'
import Pill from '../components/Pill'
import { saveSettings } from '../db/db'
import { DEFAULT_SALARY, DEFAULT_SALARY_DAY, type MonthKey, type Settings } from '../db/types'
import { useSettings } from '../hooks/useData'
import {
  cashOutlook, dayLabel, paydayReached, projectCash, statement, statementLabel, statementOf, todayKey,
  type CashEvent, type Statement,
} from '../lib/amex'
import { formatEuro, formatEuroCompact, parseNumber, toInputString } from '../lib/format'
import { addMonths } from '../lib/months'

/** Testo del campo → numero (vuoto = 0, non valido = null). */
const toNum = (t: string) => (t.trim() === '' ? 0 : parseNumber(t))

export default function Liquidity() {
  const settings = useSettings()
  if (!settings) return <main className="page" /> // caricamento
  return <LiquidityPage settings={settings} />
}

function LiquidityPage({ settings }: { settings: Settings }) {
  const today = todayKey()
  const saved = settings.cash

  // --- Campi (testo), partono dai valori salvati ---
  const [bankText, setBankText] = useState(saved ? toInputString(saved.bank, true) : '')
  const [amexText, setAmexText] = useState<Record<MonthKey, string>>(() =>
    Object.fromEntries(Object.entries(saved?.amex ?? {}).map(([k, v]) => [k, toInputString(v, true)])),
  )
  const [salaryText, setSalaryText] = useState(toInputString(settings.salaryEstimate ?? DEFAULT_SALARY, true))
  const [dayText, setDayText] = useState(String(settings.salaryDay ?? DEFAULT_SALARY_DAY))

  const bank = toNum(bankText) ?? 0
  const amex: Record<MonthKey, number> = Object.fromEntries(
    Object.entries(amexText).map(([k, t]) => [k, toNum(t) ?? 0]),
  )
  const salary = toNum(salaryText) ?? 0
  const salaryDay = clampDay(parseNumber(dayText))

  // si parte dal giorno del saldo: gli stipendi arrivati da allora a oggi vanno contati
  const bankDate = saved?.date ?? today
  const salaryReceived = saved?.salaryReceived ?? false
  const outlook = cashOutlook({ date: bankDate, bank, amex, salary, salaryDay, salaryReceived }, today)
  const next = outlook.after[0]
  /** Totale dei movimenti di un tipo fino al prossimo addebito. */
  const totalToNext = (kind: CashEvent['kind']) => outlook.events
    .filter((e) => e.kind === kind && e.date <= next.statement.charge)
    .reduce((sum, e) => sum + e.amount, 0)
  const salaryToNext = totalToNext('salary')

  /** Salva saldo e estratti se i valori sono validi. La data cambia solo se cambia il saldo del conto. */
  function saveCash(newBank: string, newAmex: Record<MonthKey, string>) {
    const b = toNum(newBank)
    const entries = Object.entries(newAmex).map(([k, t]) => [k, toNum(t)] as const)
    if (b === null || entries.some(([, v]) => v === null)) return // aspetta un numero valido
    const date = saved && newBank === bankText ? saved.date : today
    // teniamo solo gli estratti non ancora addebitati il giorno del saldo
    const oldest = addMonths(statementOf(date), -1)
    saveSettings({
      cash: { date, bank: b, salaryReceived: saved?.date.slice(0, 7) === date.slice(0, 7) && salaryReceived, amex: Object.fromEntries(entries.filter(([k]) => k >= oldest)) as Record<MonthKey, number> },
    })
  }

  // saldi inseriti un altro giorno: nel frattempo ci sono stati stipendi o addebiti?
  const stale = saved && saved.date < today
  const missedEvents = stale
    ? projectCash({ date: saved.date, bank: 0, salary, salaryDay, salaryReceived, amex: saved.amex, until: today })
      .filter((e) => e.kind !== 'start' && e.date <= today)
    : []

  return (
    <main className="page">
      <h1>Liquidità</h1>

      {/* --- Saldo previsto dopo gli addebiti --- */}
      <section className="card hero">
        <div className="text-label">Dopo l'Amex del {dayLabel(next.statement.charge, true)}</div>
        <div className={'text-hero num' + (next.balance < 0 ? ' negative' : '')}>{formatEuro(next.balance)}</div>
        <div className="text-caption hero-date">
          Saldo {bankDate === today ? 'oggi' : `del ${dayLabel(bankDate)}`} {formatEuro(bank)}
          {salaryToNext !== 0 && ` · stipendio +${formatEuro(salaryToNext)}`}
          {` · Amex ${formatEuro(totalToNext('amex'))}`}
        </div>
        <Pill amount={next.balance - bank} />
        {outlook.after.slice(1).map((a) => (
          <div key={a.statement.start} className="hero-foot liquidity-next">
            <div>
              <div className="text-caption">Dopo l'Amex del {dayLabel(a.statement.charge, true)}</div>
              <div className={'text-amount num' + (a.balance < 0 ? ' negative' : '')}>{formatEuro(a.balance)}</div>
            </div>
            <Pill amount={a.balance - bank} />
          </div>
        ))}
      </section>

      <CashChart events={outlook.events} today={today} />

      {/* --- Saldi di oggi --- */}
      <div className="form-section text-label">Saldi di oggi</div>
      <section className="card">
        {stale && (
          <p className="info small">
            Saldo del conto inserito il <strong>{dayLabel(saved.date, true)}</strong>.
            {missedEvents.length > 0
              ? ` Da allora ${describeMissed(missedEvents)}, già contati nella stima: aggiorna il saldo per averla precisa.`
              : ' Se nel frattempo hai speso con l\'Amex, aggiorna il saldo in corso.'}
          </p>
        )}
        <MoneyInput label="Saldo del conto" value={bankText}
          onChange={(v) => { setBankText(v); saveCash(v, amexText) }} />
        {saved && salary !== 0 && paydayReached(bankDate, salaryDay) && (
          <div className="field">
            <label>Stipendio di questo mese</label>
            <div className="segmented">
              <button className={salaryReceived ? '' : 'selected'}
                onClick={() => saveSettings({ cash: { ...saved, salaryReceived: false } })}>Da aggiungere</button>
              <button className={salaryReceived ? 'selected' : ''}
                onClick={() => saveSettings({ cash: { ...saved, salaryReceived: true } })}>Già nel saldo</button>
            </div>
          </div>
        )}
        {outlook.pending.map((s, i) => {
          const closed = i === 0 && outlook.pending.length > 1
          return (
            <MoneyInput key={s.start} label={`Amex ${statementLabel(s)}`} value={amexText[s.start] ?? ''}
              hint={closed
                ? `Estratto conto chiuso · addebito il ${dayLabel(s.charge, true)}`
                : `In corso: speso finora · addebito il ${dayLabel(s.charge, true)}`}
              onChange={(v) => {
                const nextAmex = { ...amexText, [s.start]: v }
                setAmexText(nextAmex)
                saveCash(bankText, nextAmex)
              }} />
          )
        })}
      </section>

      <Simulator bank={bank} amex={amex} salary={salary} salaryDay={salaryDay}
        salaryReceived={salaryReceived} bankDate={bankDate} today={today} />

      {/* --- Parametri --- */}
      <div className="form-section text-label">Stipendio</div>
      <section className="card">
        <div className="row">
          <MoneyInput label="Netto stimato" value={salaryText}
            onChange={(v) => {
              setSalaryText(v)
              const n = toNum(v)
              if (n !== null) saveSettings({ salaryEstimate: n })
            }} />
          <MoneyInput label="Arriva il giorno" suffix="" value={dayText}
            onChange={(v) => {
              setDayText(v)
              const n = parseNumber(v)
              if (n !== null && n >= 1 && n <= 31) saveSettings({ salaryDay: Math.round(n) })
            }} />
        </div>
        <p className="text-caption subtle" style={{ margin: 0 }}>
          Lo stipendio entra prima dell'addebito Amex di fine mese. Si salva da solo.
        </p>
      </section>
    </main>
  )
}

/** Giorno dello stipendio valido (1–31), altrimenti quello predefinito. */
function clampDay(n: number | null): number {
  return n !== null && n >= 1 && n <= 31 ? Math.round(n) : DEFAULT_SALARY_DAY
}

/** "è arrivato lo stipendio e c'è stato l'addebito Amex" */
function describeMissed(events: CashEvent[]): string {
  const salary = events.some((e) => e.kind === 'salary')
  const amex = events.some((e) => e.kind === 'amex')
  if (salary && amex) return "sono passati lo stipendio e l'addebito Amex"
  return salary ? 'è arrivato lo stipendio' : "c'è stato l'addebito Amex"
}

// ---------------------------------------------------------------------------
// Grafico: saldo del conto da oggi all'ultimo addebito noto (a gradini)
// ---------------------------------------------------------------------------

function CashChart({ events, today }: { events: CashEvent[]; today: string }) {
  const c = useChartColors()
  const data = events.map((e) => ({
    ...e,
    label: e.kind === 'start' && e.date === today ? 'Oggi' : dayLabel(e.date),
  }))
  const values = data.map((d) => d.balance)
  const negative = Math.min(...values) < 0

  return (
    <ChartCard title="Saldo del conto" subtitle="Fino all'ultimo addebito Amex, con lo stipendio stimato">
      <ResponsiveContainer width="100%" height={CHART_HEIGHT}>
        <LineChart data={data} margin={{ top: 12, right: 22, left: 0, bottom: 0 }}>
          <CartesianGrid stroke={c.grid} vertical={false} />
          <XAxis dataKey="label" interval={0} {...axisProps(c)} />
          <YAxis tickFormatter={formatEuroCompact} width={58} {...yScale([...values, 0], true)}
            axisLine={false} {...axisProps(c)} />
          {negative && <ReferenceLine y={0} stroke={c.loss} strokeDasharray="4 4" />}
          <Tooltip content={<CashTooltip />} cursor={{ stroke: c.axis, strokeWidth: 1 }} />
          <Line isAnimationActive={false} type="stepAfter" dataKey="balance" name="Saldo" stroke={c.gold}
            strokeWidth={2}
            dot={(p: { cx?: number; cy?: number; index?: number; payload?: CashEvent }) => (
              <circle key={p.index} cx={p.cx} cy={p.cy} r={4} strokeWidth={2} stroke={c.surface}
                fill={p.payload && p.payload.balance < 0 ? c.loss : c.gold} />
            )}
            activeDot={{ r: 6, stroke: c.surface, strokeWidth: 2 }} />
        </LineChart>
      </ResponsiveContainer>
    </ChartCard>
  )
}

function CashTooltip({ active, payload }: { active?: boolean; payload?: { payload?: CashEvent }[] }) {
  const e = payload?.[0]?.payload
  if (!active || !e) return null
  const what = e.kind === 'start' ? 'Saldo inserito'
    : e.kind === 'salary' ? `Stipendio +${formatEuro(e.amount)}`
    : `Amex ${statementLabel(e.statement!)} ${formatEuro(e.amount)}`
  return (
    <div className="chart-tooltip">
      <div className="chart-tooltip-label">{dayLabel(e.date, true)}</div>
      <div className="chart-tooltip-row"><span>{what}</span></div>
      <strong className="text-figure">Saldo {formatEuro(e.balance)}</strong>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Simulazione di una spesa con l'Amex
// ---------------------------------------------------------------------------

interface SimProps {
  bank: number
  amex: Record<MonthKey, number>
  salary: number
  salaryDay: number
  salaryReceived: boolean
  bankDate: string // giorno del saldo del conto
  today: string
}

function Simulator({ bank, amex, salary, salaryDay, salaryReceived, bankDate, today }: SimProps) {
  // estratti in cui può finire una spesa nuova: quello in corso e i due successivi
  const open = statementOf(today)
  const options: Statement[] = [0, 1, 2].map((i) => statement(addMonths(open, i)))
  const [chosen, setChosen] = useState<MonthKey>(open)
  const [spentText, setSpentText] = useState<string | null>(null) // null = usa il saldo inserito sopra
  const [costText, setCostText] = useState('')

  const s = options.find((o) => o.start === chosen) ?? options[0]
  const spent = spentText === null ? (amex[s.start] ?? 0) : (toNum(spentText) ?? 0)
  const cost = toNum(costText) ?? 0

  /** Saldo dopo l'addebito dell'estratto scelto, con quell'importo sull'estratto. */
  function after(amountOnStatement: number): number {
    const events = projectCash({
      date: bankDate, bank, salary, salaryDay, salaryReceived, until: s.charge,
      amex: { ...amex, [s.start]: amountOnStatement },
    })
    return events[events.length - 1].balance
  }
  const withCost = after(spent + cost)
  const withoutCost = after(spent)

  return (
    <>
      <div className="form-section text-label">Simula una spesa</div>
      <section className="card">
        <div className="field">
          <label>Addebito Amex</label>
          <div className="segmented">
            {options.map((o) => (
              <button key={o.start} className={o.start === s.start ? 'selected' : ''}
                onClick={() => { setChosen(o.start); setSpentText(null) }}>
                {dayLabel(o.charge)}
              </button>
            ))}
          </div>
          <div className="field-hint">Spese dal {dayLabel(s.from)} al {dayLabel(s.to)} · addebito il {dayLabel(s.charge, true)}</div>
        </div>
        <div className="row">
          <MoneyInput label="Saldo Amex finora"
            value={spentText ?? toInputString(amex[s.start] ?? 0, true)}
            onChange={setSpentText} />
          <MoneyInput label="Spesa" value={costText} onChange={setCostText} />
        </div>

        <div className="sim-result">
          <div className="text-label subtle">Liquidità dopo il {dayLabel(s.charge, true)}</div>
          <div className="save-total">
            <span className={'text-amount num' + (withCost < 0 ? ' negative' : '')}>{formatEuro(withCost)}</span>
            {cost !== 0 && <Pill amount={-cost} />}
          </div>
          <div className="text-caption subtle">
            Senza la spesa <span className="text-figure">{formatEuro(withoutCost)}</span>
          </div>
          {withCost < 0 && (
            <p className="text-caption negative" style={{ margin: 'var(--space-2) 0 0' }}>
              Il conto andrebbe in rosso di {formatEuro(-withCost)}.
            </p>
          )}
        </div>
        <p className="text-caption subtle" style={{ margin: 'var(--space-3) 0 0' }}>
          Conta gli stipendi fino all'addebito e gli estratti inseriti sopra; le spese future
          non ancora fatte non sono considerate.
        </p>
      </section>
    </>
  )
}

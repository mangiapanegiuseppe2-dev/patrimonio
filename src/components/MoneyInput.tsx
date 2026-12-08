// Campo per inserire un numero (importo, grammi, prezzo).
// - inputMode="decimal" apre sul telefono la tastiera numerica con la virgola
// - il valore resta TESTO finché scrivi (così puoi digitare "1.234," senza che sparisca),
//   la conversione in numero la fa il form con parseNumber()
// - quando tocchi il campo, il contenuto viene selezionato: scrivi subito il nuovo valore
import { useId } from 'react'
import { parseNumber } from '../lib/format'

interface Props {
  label: string
  value: string
  onChange: (value: string) => void
  suffix?: string // es. "€" o "g"
  hint?: string // testo piccolo sotto il campo
}

export default function MoneyInput({ label, value, onChange, suffix = '€', hint }: Props) {
  const id = useId() // id univoco per collegare <label> e <input>
  const invalid = value.trim() !== '' && parseNumber(value) === null

  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <div className={'input-wrap' + (invalid ? ' invalid' : '')}>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={(e) => e.target.select()}
        />
        {suffix && <span className="suffix">{suffix}</span>}
      </div>
      {invalid && <div className="field-error">Numero non valido</div>}
      {!invalid && hint && <div className="field-hint">{hint}</div>}
    </div>
  )
}

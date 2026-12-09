// Impostazioni: versato iniziale, asset class, blocco, backup, tema, dati di esempio.
import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import AssetClassManager from '../components/AssetClassManager'
import MoneyInput from '../components/MoneyInput'
import { exportBackup, parseBackup, restoreBackup } from '../db/backup'
import { isDemoMode, saveSettings, setDemoMode } from '../db/db'
import { amexOn, type Settings as SettingsType } from '../db/types'
import { useAssetClasses, useSettings, useSnapshots } from '../hooks/useData'
import { parseNumber, toInputString } from '../lib/format'
import { disableLock, enableLock, isLockEnabled, isLockSupported } from '../lib/lock'
import { getTheme, setTheme, type ThemeChoice } from '../lib/theme'

const THEME_OPTIONS: { value: ThemeChoice; label: string }[] = [
  { value: 'auto', label: 'Automatico' },
  { value: 'notte', label: 'Notte' },
  { value: 'avorio', label: 'Avorio' },
]

export default function Settings() {
  const settings = useSettings()
  const classes = useAssetClasses()
  const snapshots = useSnapshots()
  if (!settings || !classes || !snapshots) return <main className="page" /> // caricamento

  return (
    <main className="page">
      <h1>Impostazioni</h1>

      <InitialInvested settings={settings} />

      <AssetClassManager classes={classes} snapshots={snapshots} />
      <AmexSection settings={settings} />

      <LockSection />
      <BackupSection settings={settings} />
      <ThemeSection />
      <DemoSection />
      <StorageInfo />
    </main>
  )
}

// ---------------------------------------------------------------------------

/** Capitale già investito prima di usare l'app (si somma al "totale versato" ETF). */
function InitialInvested({ settings }: { settings: SettingsType }) {
  // testo del campo: parte dal valore salvato, poi segue quello che scrivi
  const [text, setText] = useState(toInputString(settings.initialInvested, true))

  function change(value: string) {
    setText(value)
    const n = parseNumber(value)
    if (value.trim() === '' || n !== null) saveSettings({ initialInvested: n ?? 0 }) // salva subito se valido
  }

  return (
    <section className="card">
      <h2>Versato iniziale</h2>
      <MoneyInput label="Capitale investito in ETF prima di usare l'app" value={text} onChange={change}
        hint="Serve a calcolare correttamente il guadagno ETF. Si salva da solo." />
    </section>
  )
}

// ---------------------------------------------------------------------------

/** Campo "Carta Amex": si può rimuovere (sparisce da form e grafico) e rimettere. */
function AmexSection({ settings }: { settings: SettingsType }) {
  const on = amexOn(settings)
  return (
    <section className="card">
      <h2>Debiti</h2>
      <div className="item-row">
        <span>
          Carta Amex
          <span className="text-caption subtle"> · {on ? 'si sottrae dal patrimonio' : 'rimossa'}</span>
        </span>
        <button className={on ? 'danger' : ''} onClick={() => saveSettings({ amexEnabled: !on })}>
          {on ? 'Rimuovi' : 'Ripristina'}
        </button>
      </div>
      <p className="text-caption subtle" style={{ marginBottom: 0 }}>
        {on
          ? 'Se la rimuovi sparisce dal form e dalla dashboard. Gli addebiti già salvati restano nello storico.'
          : 'Il campo non compare più nel form. Gli addebiti già salvati restano nello storico.'}
      </p>
    </section>
  )
}

// ---------------------------------------------------------------------------

/** Attiva/disattiva il blocco con Face ID. */
function LockSection() {
  const [supported, setSupported] = useState<boolean | null>(null)
  const [enabled, setEnabled] = useState(isLockEnabled)
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)

  useEffect(() => {
    isLockSupported().then(setSupported)
  }, [])

  async function toggle() {
    setMessage(null)
    try {
      if (enabled) {
        if (await disableLock()) {
          setEnabled(false)
          setMessage({ text: 'Blocco disattivato.' })
        }
      } else {
        await enableLock()
        setEnabled(true)
        setMessage({ text: 'Blocco attivo: Face ID verrà chiesto a ogni apertura.' })
      }
    } catch {
      setMessage({ text: 'Operazione annullata.', error: true })
    }
  }

  return (
    <section className="card">
      <h2>Blocco con Face ID</h2>
      {supported === false ? (
        <p className="text-caption subtle" style={{ marginBottom: 0 }}>
          Non disponibile su questo dispositivo o browser. Su iPhone funziona con l\'app
          aperta dalla Home.
        </p>
      ) : (
        <>
          <p className="text-caption subtle">
            {enabled
              ? 'Attivo: all\'apertura (e dopo 1 minuto fuori dall\'app) serve Face ID o il codice del telefono.'
              : 'Chiede Face ID ogni volta che apri l\'app. iOS salverà una passkey "Patrimonio" nel Portachiavi.'}
          </p>
          <button onClick={toggle} disabled={supported === null}>
            {enabled ? 'Disattiva blocco' : 'Attiva blocco con Face ID'}
          </button>
          {message && <p className={'small ' + (message.error ? 'negative' : 'positive')}>{message.text}</p>}
        </>
      )}
    </section>
  )
}

// ---------------------------------------------------------------------------

function BackupSection({ settings }: { settings: SettingsType }) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState<{ text: string; error?: boolean } | null>(null)

  const last = settings.lastBackupAt
  const daysAgo = last ? Math.floor((Date.now() - last) / 86_400_000) : null

  async function doExport() {
    try {
      await exportBackup()
      setMessage({ text: 'Backup esportato.' })
    } catch (err) {
      setMessage({ text: 'Export non riuscito: ' + (err as Error).message, error: true })
    }
  }

  async function doImport(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = '' // così puoi riselezionare lo stesso file
    if (!file) return
    try {
      const backup = parseBackup(await file.text())
      const n = backup.snapshots.length
      const months = n === 1 ? '1 mese' : `${n} mesi`
      const when = backup.exportedAt ? new Date(backup.exportedAt).toLocaleDateString('it-IT') : '?'
      const ok = window.confirm(
        `Il backup del ${when} contiene ${months}.\n\n` +
        'TUTTI i dati attuali verranno sostituiti. Continuare?',
      )
      if (!ok) return
      await restoreBackup(backup)
      setMessage({ text: `Backup importato: ${months}.` })
    } catch (err) {
      setMessage({ text: (err as Error).message, error: true })
    }
  }

  return (
    <section className="card">
      <h2>Backup</h2>
      <p className="text-caption subtle">
        I dati sono salvati solo su questo dispositivo. Esporta un backup ogni tanto
        (es. una volta al mese) e salvalo in File, iCloud o Google Drive.
      </p>
      <p className={'small ' + (daysAgo === null || daysAgo > 45 ? 'warning-text' : '')}>
        Ultimo backup:{' '}
        {last ? `${new Date(last).toLocaleDateString('it-IT')} (${daysAgo === 0 ? 'oggi' : `${daysAgo} giorni fa`})` : 'mai'}
      </p>
      <div className="button-row">
        <button className="primary" onClick={doExport}>Esporta backup</button>
        <button onClick={() => fileInput.current?.click()}>Importa backup</button>
      </div>
      {/* selettore di file nascosto, aperto dal bottone "Importa" */}
      <input ref={fileInput} type="file" accept="application/json,.json" hidden onChange={doImport} />
      {message && <p className={'small ' + (message.error ? 'negative' : 'positive')}>{message.text}</p>}
    </section>
  )
}

// ---------------------------------------------------------------------------

function ThemeSection() {
  const [theme, setThemeState] = useState<ThemeChoice>(getTheme())

  function chooseTheme(choice: ThemeChoice) {
    setTheme(choice) // salva e applica
    setThemeState(choice) // aggiorna il bottone selezionato
  }

  return (
    <section className="card">
      <h2>Tema</h2>
      <div className="segmented">
        {THEME_OPTIONS.map((opt) => (
          <button key={opt.value} className={theme === opt.value ? 'selected' : ''}
            onClick={() => chooseTheme(opt.value)}>
            {opt.label}
          </button>
        ))}
      </div>
      <p className="text-caption subtle" style={{ marginBottom: 0 }}>
        "Automatico" usa Notte, oppure Avorio se il telefono è in modalità chiara.
      </p>
    </section>
  )
}

// ---------------------------------------------------------------------------

function DemoSection() {
  const demo = isDemoMode()
  return (
    <section className="card">
      <h2>Dati di esempio</h2>
      <p className="text-caption subtle">
        {demo
          ? 'Stai guardando dati inventati. Disattivando torni ai tuoi dati veri (che non sono stati toccati).'
          : 'Mostra 24 mesi di dati inventati per vedere subito i grafici. ' +
            'I tuoi dati veri restano al sicuro, in un archivio separato.'}
      </p>
      <button onClick={() => setDemoMode(!demo)}>
        {demo ? 'Disattiva dati di esempio' : 'Attiva dati di esempio'}
      </button>
    </section>
  )
}

// ---------------------------------------------------------------------------

/** Mostra se il browser ha concesso l'archiviazione persistente. */
function StorageInfo() {
  const [persisted, setPersisted] = useState<boolean | null>(null)
  useEffect(() => {
    navigator.storage?.persisted?.().then(setPersisted)
  }, [])
  if (persisted === null) return null
  return (
    <p className="text-caption subtle center">
      Archiviazione persistente: {persisted ? 'attiva ✓' : 'non concessa (installa l\'app sulla Home)'}
    </p>
  )
}

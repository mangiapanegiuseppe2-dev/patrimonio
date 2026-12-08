// "Cancello" davanti all'app: se il blocco è attivo, mostra la schermata di sblocco
// invece dell'app finché Face ID non va a buon fine.
//
// - All'apertura prova subito a chiedere Face ID.
// - Se esci dall'app (o cambi app) per più di LOCK_AFTER_MS, al ritorno si ri-blocca.
// - Mentre l'app è in background, il contenuto viene coperto: così non si vede
//   nemmeno nell'anteprima del multitasking dell'iPhone.
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { isLockEnabled, unlock } from '../lib/lock'

const LOCK_AFTER_MS = 60_000 // 1 minuto

export default function LockGate({ children }: { children: ReactNode }) {
  const [locked, setLocked] = useState(isLockEnabled)
  const [hidden, setHidden] = useState(false) // app in background
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const hiddenAt = useRef<number | null>(null)

  async function tryUnlock() {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      if (await unlock()) setLocked(false)
      else setError('Verifica non riuscita.')
    } catch {
      // l'utente ha annullato, o iOS non ha permesso la richiesta senza un tocco
      setError(null)
    } finally {
      setBusy(false)
    }
  }

  // all'apertura: prova subito a sbloccare
  useEffect(() => {
    if (locked) tryUnlock()
  }, []) // [] = solo una volta, all'apertura

  // ri-blocca dopo un po' di tempo in background
  useEffect(() => {
    function onVisibility() {
      if (!isLockEnabled()) return
      if (document.visibilityState === 'hidden') {
        hiddenAt.current = Date.now()
        setHidden(true)
      } else {
        const away = hiddenAt.current ? Date.now() - hiddenAt.current : 0
        setHidden(false)
        if (away > LOCK_AFTER_MS) setLocked(true)
      }
    }
    document.addEventListener('visibilitychange', onVisibility)
    return () => document.removeEventListener('visibilitychange', onVisibility)
  }, [])

  if (locked) {
    return (
      <div className="lock-screen">
        <div className="lock-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="11" width="16" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
        </div>
        <h1>Patrimonio</h1>
        <p className="muted">App bloccata</p>
        <button className="primary" onClick={tryUnlock} disabled={busy}>
          Sblocca con Face ID
        </button>
        {error && <p className="negative small">{error}</p>}
      </div>
    )
  }

  return (
    <>
      {children}
      {/* copertura mentre l'app è in background (anteprima multitasking) */}
      {hidden && <div className="privacy-cover" />}
    </>
  )
}

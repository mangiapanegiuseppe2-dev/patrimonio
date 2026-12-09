// Punto di ingresso: monta l'app React dentro <div id="root"> di index.html
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import LockGate from './components/LockGate'
// Font del design system, inclusi nell'app (solo caratteri latini, pesi usati)
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/cormorant-garamond/latin-500.css'
import '@fontsource/cormorant-garamond/latin-600.css'
// Design system OwnWise (colori, font, testi) e poi lo stile delle schermate
import './ownwise-theme.css'
import './styles.css'
import { requestPersistentStorage } from './db/db'
import { applyTheme, getTheme } from './lib/theme'

// Applichiamo il tema PRIMA di disegnare l'app, così non c'è il "lampo" di colore sbagliato
applyTheme(getTheme())

// Chiediamo subito al browser di non cancellare i dati salvati
requestPersistentStorage()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {/* se il blocco Face ID è attivo, LockGate mostra l'app solo dopo lo sblocco */}
    <LockGate>
      <App />
    </LockGate>
  </StrictMode>,
)

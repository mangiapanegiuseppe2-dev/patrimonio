// Tema dell'app (design system OwnWise): "notte" (scuro) o "avorio" (chiaro).
// "auto" = nessun attributo su <html>: il CSS usa Notte, oppure Avorio se il telefono
// è in modalità chiara (vedi ownwise-theme.css). "notte"/"avorio" lo forzano.
// La scelta è salvata in localStorage (è una preferenza del dispositivo, non un dato).

export type ThemeChoice = 'auto' | 'notte' | 'avorio'

const THEME_KEY = 'patrimonio.theme'

export function getTheme(): ThemeChoice {
  try {
    const t = localStorage.getItem(THEME_KEY)
    // valori della versione precedente (chiaro/scuro)
    if (t === 'light') return 'avorio'
    if (t === 'dark') return 'notte'
    return t === 'notte' || t === 'avorio' ? t : 'auto'
  } catch {
    return 'auto'
  }
}

/** Applica il tema mettendo data-theme="notte|avorio" su <html>. */
export function applyTheme(choice: ThemeChoice) {
  const root = document.documentElement
  if (choice === 'auto') delete root.dataset.theme
  else root.dataset.theme = choice
  syncSystemBar()
  // avvisa chi ascolta (es. i grafici) che i colori sono cambiati
  window.dispatchEvent(new Event('themechange'))
}

/** Colora la barra di sistema del telefono con lo sfondo del tema (--bg). */
function syncSystemBar() {
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim()
  const meta = document.querySelector('meta[name="theme-color"]')
  if (bg && meta) meta.setAttribute('content', bg)
}

// in automatico, se il telefono passa da chiaro a scuro aggiorniamo anche la barra
if (typeof window !== 'undefined') {
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', syncSystemBar)
}

export function setTheme(choice: ThemeChoice) {
  try {
    if (choice === 'auto') localStorage.removeItem(THEME_KEY)
    else localStorage.setItem(THEME_KEY, choice)
  } catch {
    // localStorage non disponibile: il tema vale solo fino alla chiusura
  }
  applyTheme(choice)
}

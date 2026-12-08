// Tema chiaro/scuro.
// "auto" segue l'impostazione del telefono; "light"/"dark" la forzano.
// La scelta è salvata in localStorage (è una preferenza del dispositivo, non un dato).

export type ThemeChoice = 'auto' | 'light' | 'dark'

const THEME_KEY = 'patrimonio.theme'

export function getTheme(): ThemeChoice {
  try {
    const t = localStorage.getItem(THEME_KEY)
    return t === 'light' || t === 'dark' ? t : 'auto'
  } catch {
    return 'auto'
  }
}

/**
 * Applica il tema mettendo data-theme="light|dark" su <html>.
 * Il CSS (styles.css) legge questo attributo per scegliere i colori.
 */
export function applyTheme(choice: ThemeChoice) {
  const root = document.documentElement
  if (choice === 'auto') delete root.dataset.theme
  else root.dataset.theme = choice
  // avvisa chi ascolta (es. i grafici) che i colori sono cambiati
  window.dispatchEvent(new Event('themechange'))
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

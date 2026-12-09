// Configurazione di Vite (il "motore" che avvia l'app in sviluppo e crea la versione finale)
// e del plugin PWA (che la rende installabile e utilizzabile offline).
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  // './' = indirizzi relativi: l'app funziona in qualsiasi sottocartella,
  // ad esempio https://<utente>.github.io/patrimonio/
  base: './',

  // Recharts rende il file principale ~800 KB (250 KB compresso): per un'app che
  // resta salvata sul telefono va benissimo, quindi alziamo la soglia dell'avviso
  build: { chunkSizeWarningLimit: 1000 },

  plugins: [
    react(),
    VitePWA({
      // quando pubblichi una nuova versione, l'app si aggiorna da sola alla riapertura
      registerType: 'autoUpdate',

      // file statici da includere oltre a quelli generati dalla build
      includeAssets: ['favicon.svg', 'favicon-32.png', 'apple-touch-icon.png'],

      // "Manifest": descrive l'app al telefono (nome, icona, colori, schermo intero)
      manifest: {
        name: 'OwnWise',
        short_name: 'OwnWise',
        description: 'Il mio patrimonio netto, mese per mese',
        lang: 'it',
        start_url: './',
        scope: './',
        display: 'standalone', // si apre a schermo intero, senza la barra del browser
        orientation: 'portrait',
        theme_color: '#0B0B0C',
        background_color: '#0B0B0C',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          // "maskable": Android può ritagliarla a cerchio/goccia (il disegno sta nella zona sicura)
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },

      // Service worker: salva una copia di tutti i file dell'app,
      // così si apre anche senza connessione
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
      },
    }),
  ],
})

# Patrimonio

PWA personale per tracciare il patrimonio netto mese per mese.
Gratuita, senza backend: i dati restano solo sul dispositivo (IndexedDB).

App online: https://mangiapanegiuseppe2-dev.github.io/patrimonio/

## Comandi

```bash
npm install      # installa le dipendenze (la prima volta)
npm run dev      # avvia in locale su http://localhost:5173 (e sulla rete Wi-Fi)
npm test         # esegue i test dei calcoli
npm run build    # crea la versione finale in dist/
```

Ogni `git push` sul ramo `main` pubblica automaticamente la nuova versione
(vedi `.github/workflows/deploy.yml`).

## Dove trovare le cose

| Cosa | File |
|---|---|
| Tutti i calcoli | `src/lib/calc.ts` |
| Formato italiano (€ 1.234,56) | `src/lib/format.ts` |
| Struttura dei dati | `src/db/types.ts` |
| Database, demo, backup | `src/db/` |
| Schermate | `src/pages/` |
| Grafici | `src/components/charts/` |
| Colori e stile | `src/styles.css` |

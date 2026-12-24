// Componente principale: decide quale schermata mostrare in base all'indirizzo.
// Usiamo HashRouter (indirizzi tipo .../#/storico) perché funziona su GitHub Pages
// senza configurazioni particolari del server.
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import BottomNav from './components/BottomNav'
import { isDemoMode, setDemoMode } from './db/db'
import Dashboard from './pages/Dashboard'
import UpdateMonth from './pages/UpdateMonth'
import History from './pages/History'
import Trends from './pages/Trends'
import Liquidity from './pages/Liquidity'
import Settings from './pages/Settings'

export default function App() {
  return (
    <HashRouter>
      {/* striscia sempre visibile in modalità demo, per non confondere i dati finti con i veri */}
      {isDemoMode() && (
        <div className="demo-stripe">
          <span>Dati di esempio</span>
          <button onClick={() => setDemoMode(false)}>Esci dalla demo</button>
        </div>
      )}
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/andamento" element={<Trends />} />
        <Route path="/liquidita" element={<Liquidity />} />
        {/* /aggiorna = mese da compilare; /aggiorna/2026-10 = modifica di un mese preciso */}
        <Route path="/aggiorna" element={<UpdateMonth />} />
        <Route path="/aggiorna/:month" element={<UpdateMonth />} />
        <Route path="/storico" element={<History />} />
        <Route path="/impostazioni" element={<Settings />} />
        {/* indirizzo sconosciuto → torna alla dashboard */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <BottomNav />
    </HashRouter>
  )
}

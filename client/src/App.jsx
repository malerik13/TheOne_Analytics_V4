import { useEffect, useState } from 'react'
import { BrowserRouter, HashRouter, Navigate, Route, Routes } from 'react-router-dom'
import { DashboardLayout } from './components/DashboardLayout'
import { OverviewPage } from './pages/OverviewPage'
import { PairDetailsPage } from './pages/PairDetailsPage'
import { OrderDetailsPage } from './pages/OrderDetailsPage'
import { Settings } from './pages/Settings'
import { AlphaReportPage } from './pages/AlphaReportPage'
import { LostDealsTab } from './pages/analytics/LostDealsTab'
import { AboutPage } from './pages/AboutPage'
import { UpdatesPage } from './pages/UpdatesPage'

const SHOW_NET_PROFIT_KEY = 'theone.settings.showNetProfit'

const readShowNetProfit = () => {
  if (typeof window === 'undefined') return false
  const stored = window.localStorage.getItem(SHOW_NET_PROFIT_KEY)
  return stored === 'true'
}

function App() {
  const Router = import.meta.env.VITE_ROUTER_MODE === 'hash' ? HashRouter : BrowserRouter
  const [showNetProfit, setShowNetProfit] = useState(() => readShowNetProfit())

  useEffect(() => {
    if (typeof window === 'undefined') return
    window.localStorage.setItem(SHOW_NET_PROFIT_KEY, String(showNetProfit))
  }, [showNetProfit])

  return (
    <Router>
      <DashboardLayout>
        <Routes>
          <Route path="/" element={<OverviewPage showNetProfit={showNetProfit} />} />
          <Route path="/orders" element={<Navigate to="/" replace />} />
          <Route path="/lost-deals" element={<LostDealsTab />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/updates" element={<UpdatesPage />} />
          <Route path="/reports/alpha" element={<AlphaReportPage />} />
          <Route path="/order" element={<Navigate to="/" replace />} />
          <Route
            path="/settings"
            element={
              <Settings
                showNetProfit={showNetProfit}
                onShowNetProfitChange={setShowNetProfit}
              />
            }
          />
          <Route
            path="/pair/:slug"
            element={<PairDetailsPage showNetProfit={showNetProfit} />}
          />
          <Route
            path="/order/:orderId"
            element={<OrderDetailsPage showNetProfit={showNetProfit} />}
          />
        </Routes>
      </DashboardLayout>
    </Router>
  )
}

export default App

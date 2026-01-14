import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { DashboardLayout } from './components/DashboardLayout'
import { OverviewPage } from './pages/OverviewPage'
import { PairDetailsPage } from './pages/PairDetailsPage'
import { OrderDetailsPage } from './pages/OrderDetailsPage'
import { Orders } from './pages/Orders'
import { Settings } from './pages/Settings'

function App() {
  return (
    <BrowserRouter>
      <DashboardLayout>
        <Routes>
          <Route path="/" element={<OverviewPage />} />
          <Route path="/orders" element={<Orders />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/pair/:slug" element={<PairDetailsPage />} />
          <Route path="/order/:orderId" element={<OrderDetailsPage />} />
        </Routes>
      </DashboardLayout>
    </BrowserRouter>
  )
}

export default App

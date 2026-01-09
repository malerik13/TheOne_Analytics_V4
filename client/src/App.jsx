import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { OverviewPage } from './pages/OverviewPage'
import { PairDetailsPage } from './pages/PairDetailsPage'
import { OrderDetailsPage } from './pages/OrderDetailsPage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/pair/:slug" element={<PairDetailsPage />} />
        <Route path="/order/:orderId" element={<OrderDetailsPage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App

import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { OverviewPage } from './pages/OverviewPage'
import { PairDetailsPage } from './pages/PairDetailsPage'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/pair/:slug" element={<PairDetailsPage />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App

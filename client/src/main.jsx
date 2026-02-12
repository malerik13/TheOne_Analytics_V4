import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { setupMockApi } from './mock/mockApi'

const useMockApi = import.meta.env.VITE_USE_MOCK_API !== '0'

if (useMockApi) {
  setupMockApi()
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

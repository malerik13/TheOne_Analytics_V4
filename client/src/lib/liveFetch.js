const useMockApi = import.meta.env.VITE_USE_MOCK_API !== '0'
const forceLiveOrders = import.meta.env.VITE_MOCK_ORDERS === '0'

export const fetchLive = (input, init) => {
  // Default path: use current fetch (mock interceptor included).
  // Bypass to original fetch only when mock API is enabled but orders are forced live.
  if (!useMockApi || !forceLiveOrders) {
    return fetch(input, init)
  }
  if (typeof window === 'undefined') {
    return fetch(input, init)
  }
  const originalFetch = window.__theoneOriginalFetch
  if (typeof originalFetch === 'function') {
    return originalFetch(input, init)
  }
  return fetch(input, init)
}

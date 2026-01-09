import { format } from 'date-fns'
import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8002'

const defaultRange = () => {
  const now = new Date()
  const start = new Date(now)
  start.setDate(start.getDate() - 3)
  return { start, end: now }
}

const formatPercent = (value) => {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return `${(value * 100).toFixed(2)}%`
}

const formatTime = (iso) => {
  if (!iso) return '—'
  const date = new Date(iso)
  return format(date, 'yyyy-MM-dd HH:mm:ss')
}

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
})

const formatCurrency = (value) => {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return currencyFormatter.format(value)
}

export function PairDetailsPage() {
  const { slug } = useParams()
  const location = useLocation()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const { assetIn, assetOut } = useMemo(() => {
    if (!slug) return { assetIn: '', assetOut: '' }
    const [a, b] = slug.split('-')
    return { assetIn: a, assetOut: b }
  }, [slug])

  useEffect(() => {
    if (!assetIn || !assetOut) return
    const { start, end } = defaultRange()
    const params = new URLSearchParams({
      pair_slug: `${assetIn}-${assetOut}`,
      start: start.toISOString(),
      end: end.toISOString(),
    })
    const fetchOrders = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(`${API_BASE}/api/v4/orders?${params.toString()}`)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const payload = await res.json()
        setOrders(payload.orders || [])
      } catch {
        setError('Failed to load orders')
      } finally {
        setLoading(false)
      }
    }
    fetchOrders()
  }, [assetIn, assetOut])

  const showAnomaliesOnly = useMemo(() => {
    const params = new URLSearchParams(location.search)
    return params.get('filter') === 'anomalies'
  }, [location.search])

  const filteredOrders = useMemo(() => {
    if (!showAnomaliesOnly) return orders
    return orders.filter((o) => {
      const miss = o.miss_pct
      const latency = o.latency_ms
      const missBad = miss !== null && miss !== undefined && Math.abs(miss) > 0.01
      const latencyBad = latency !== null && latency !== undefined && latency > 500
      return missBad || latencyBad
    })
  }, [orders, showAnomaliesOnly])

  return (
    <div className="min-h-screen px-6 py-10 text-white">
      <div className="mx-auto w-full max-w-6xl rounded-3xl border border-slate-700/60 bg-ink-900/70 p-8">
        <div className="flex flex-col gap-2">
          <p className="text-sm uppercase tracking-[0.25em] text-fog-400">Pair</p>
          <h1 className="text-3xl font-semibold">
            Analysis: {assetIn} → {assetOut}
          </h1>
          <p className="text-fog-400 text-sm">
            Worst orders first, showing per-order miss %, latency, and venue.
          </p>
        </div>
        <div className="mt-6 overflow-x-auto">
          {loading && (
            <div className="rounded-xl border border-slate-700/60 bg-ink-800/60 px-4 py-3 text-sm text-fog-200">
              Loading...
            </div>
          )}
          {error && (
            <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
              {error}
            </div>
          )}
          {!loading && !error && (
            <table className="min-w-full border-separate border-spacing-y-2 text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.18em] text-fog-400">
                <tr>
                  <th className="px-3">ID</th>
                  <th className="px-3">Time</th>
                  <th className="px-3">Venue</th>
                  <th className="px-3">Execution</th>
                  <th className="px-3">Miss %</th>
                  <th className="px-3">Fee ($)</th>
                  <th className="px-3">Latency</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map((order) => {
                  const miss = order.miss_pct
                  const factBad = miss !== null && miss !== undefined && miss > 0.01
                  const missBad = miss !== null && miss !== undefined && miss > 0.1
                  return (
                    <tr
                      key={order.order_id}
                      className="rounded-xl bg-ink-900/60 transition hover:bg-ink-800/70"
                    >
                      <td className="px-3 py-3 font-mono text-xs text-gray-400">
                        <Link
                          to={`/order/${order.order_id}`}
                          className="underline-offset-2 hover:text-fog-100 hover:underline"
                        >
                          {order.order_id}
                        </Link>
                      </td>
                      <td className="px-3 py-3 text-fog-100">
                        {formatTime(order.created_at)}
                      </td>
                      <td className="px-3 py-3 text-fog-200">
                        {order.venue_id ?? 'Unknown'}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex flex-col items-start gap-1">
                          <span className="text-xs uppercase tracking-wide text-fog-400">
                            Est
                          </span>
                          <span className="text-fog-300">
                            {order.raw_est?.toFixed
                              ? order.raw_est.toFixed(5)
                              : order.raw_est}
                          </span>
                          <span className="text-xs uppercase tracking-wide text-fog-400">
                            Fact
                          </span>
                          <span
                            className={
                              factBad ? 'text-rose-300 font-semibold' : 'text-fog-50'
                            }
                          >
                            {order.exec_out?.toFixed
                              ? order.exec_out.toFixed(5)
                              : order.exec_out}
                          </span>
                        </div>
                      </td>
                      <td
                        className={`px-3 py-3 ${
                          missBad ? 'text-rose-300 font-semibold' : 'text-fog-100'
                        }`}
                      >
                        {formatPercent(order.miss_pct)}
                      </td>
                      <td
                        className={`px-3 py-3 ${
                          order.fee_usd != null
                            ? order.fee_usd >= 0
                              ? 'text-emerald-300'
                              : 'text-rose-300'
                            : 'text-fog-200'
                        }`}
                      >
                        {formatCurrency(order.fee_usd)}
                      </td>
                      <td className="px-3 py-3 text-fog-200">
                        {order.latency_ms ? `${Math.round(order.latency_ms)} ms` : '—'}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}

import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { format } from 'date-fns'
import { OrderRouteVisualizer } from '../components/OrderRouteVisualizer'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8002'

const formatDateTime = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return format(d, 'yyyy-MM-dd HH:mm:ss')
}

const formatPercent = (value) => {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  return `${(value * 100).toFixed(2)}%`
}

const formatNumber = (value, digits = 2) => {
  if (value === null || value === undefined || Number.isNaN(value)) return '—'
  if (typeof value === 'number') return value.toFixed(digits)
  return value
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

const statusBadge = (status) => {
  const successCodes = new Set([5, '5', 'FILLED', 'filled', 'Filled'])
  const isOk = successCodes.has(status)
  return {
    label: isOk ? 'Filled' : 'Failed',
    tone: isOk
      ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/40'
      : 'bg-rose-500/15 text-rose-200 border border-rose-400/40',
  }
}

export function OrderDetailsPage() {
  const { orderId } = useParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!orderId) return
    const fetchDetail = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(`${API_BASE}/api/v4/order/${orderId}`)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const payload = await res.json()
        if (payload.error) throw new Error(payload.error)
        setData(payload)
      } catch (err) {
        setError(err.message || 'Failed to load order detail')
      } finally {
        setLoading(false)
      }
    }
    fetchDetail()
  }, [orderId])

  const info = data?.info || {}
  const metrics = data?.metrics || {}
  const timeline = data?.timeline || []
  const matches = data?.matches || []
  const badge = statusBadge(info.status)

  const cards = [
    {
      label: 'Volume Out',
      value: metrics.exec_out != null ? formatNumber(metrics.exec_out, 4) : '—',
    },
    {
      label: 'Target Estimate',
      value: metrics.target_est != null ? formatNumber(metrics.target_est, 4) : '—',
    },
    {
      label: 'Slippage',
      value: metrics.miss_pct != null ? formatPercent(metrics.miss_pct) : '—',
      tone:
        metrics.miss_pct != null
          ? metrics.miss_pct > 0
            ? 'text-rose-300'
            : 'text-emerald-300'
          : 'text-fog-200',
    },
    {
      label: 'Latency',
      value: metrics.latency != null ? `${Math.round(metrics.latency)} ms` : '—',
    },
    {
      label: 'Fee / Margin',
      value: metrics.fee_usd != null ? formatCurrency(metrics.fee_usd) : '—',
      tone:
        metrics.fee_usd != null
          ? metrics.fee_usd >= 0
            ? 'text-emerald-300'
            : 'text-rose-300'
          : 'text-fog-200',
    },
  ]

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
        {loading && (
          <div className="rounded-xl border border-slate-700/60 bg-ink-900/60 px-4 py-3 text-sm text-fog-200">
            Loading order data...
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
            {error}
          </div>
        )}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.25em] text-fog-400">Order</p>
            <h1 className="text-3xl font-semibold">
              {info.asset_in} → {info.asset_out}
            </h1>
            <p className="text-sm text-fog-300 font-mono">ID: {info.order_id || orderId}</p>
          </div>
          <span className={`rounded-full px-4 py-2 text-sm font-medium ${badge.tone}`}>
            {badge.label}
          </span>
        </div>

        <div className="grid gap-4 md:grid-cols-4">
          {cards.map((card) => (
            <div
              key={card.label}
              className="rounded-2xl border border-slate-700/60 bg-ink-900/70 p-4 shadow-glow"
            >
              <p className="text-xs uppercase tracking-[0.2em] text-fog-400">{card.label}</p>
              <p className={`mt-2 text-2xl font-semibold ${card.tone || 'text-white'}`}>
                {card.value}
              </p>
            </div>
          ))}
        </div>

        <OrderRouteVisualizer
          assetIn={info.asset_in}
          assetOut={info.asset_out}
          matches={matches}
        />

        <div className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-700/60 bg-ink-900/70 p-5">
            <h2 className="text-lg font-semibold text-white">Info</h2>
            <div className="mt-3 space-y-2 text-sm text-fog-200">
              <div className="flex justify-between">
                <span>Created</span>
                <span>{formatDateTime(info.created_at)}</span>
              </div>
              <div className="flex justify-between">
                <span>Updated</span>
                <span>{formatDateTime(info.updated_at)}</span>
              </div>
              <div className="flex justify-between">
                <span>Filled Ratio</span>
                <span>{info.filled_ratio != null ? formatPercent(info.filled_ratio) : '—'}</span>
              </div>
              <div className="flex justify-between">
                <span>Gap</span>
                <span>{metrics.gap != null ? formatNumber(metrics.gap, 4) : '—'}</span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-700/60 bg-ink-900/70 p-5">
            <h2 className="text-lg font-semibold text-white">Timeline</h2>
            <div className="mt-4 space-y-4">
              {timeline.map((item, idx) => (
                <div key={`${item.event}-${idx}`} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span className="h-3 w-3 rounded-full bg-tide-500" />
                    {idx < timeline.length - 1 && (
                      <span className="mt-1 h-full w-px bg-slate-700/70"></span>
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-white">{item.event}</p>
                    <p className="text-xs text-fog-400">{formatDateTime(item.time)}</p>
                    <p className="text-sm text-fog-200">{item.details}</p>
                  </div>
                </div>
              ))}
              {timeline.length === 0 && (
                <p className="text-sm text-fog-400">No timeline events available.</p>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-700/60 bg-ink-900/70 p-5">
          <h2 className="text-lg font-semibold text-white">Matches</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.18em] text-fog-400">
                <tr>
                  <th className="px-3 py-2">Time</th>
                  <th className="px-3 py-2">Venue</th>
                  <th className="px-3 py-2">Price</th>
                  <th className="px-3 py-2">Amount</th>
                  <th className="px-3 py-2">Taker Price</th>
                </tr>
              </thead>
              <tbody>
                {matches.map((m) => (
                  <tr key={m.id} className="border-b border-slate-800/70 last:border-0">
                    <td className="px-3 py-2 text-fog-200">{formatDateTime(m.date)}</td>
                    <td className="px-3 py-2 text-fog-100">{m.venue}</td>
                    <td className="px-3 py-2 text-fog-200">{formatNumber(m.price, 5)}</td>
                    <td className="px-3 py-2 text-fog-200">{formatNumber(m.amount, 4)}</td>
                    <td className="px-3 py-2 text-fog-200">{formatNumber(m.taker_price, 5)}</td>
                  </tr>
                ))}
                {matches.length === 0 && (
                  <tr>
                    <td className="px-3 py-3 text-fog-400" colSpan={5}>
                      No matches recorded.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-700/60 bg-ink-900/70 p-5">
          <details>
            <summary className="cursor-pointer text-sm font-semibold text-white">
              Raw JSON
            </summary>
            <pre className="mt-3 overflow-x-auto rounded-xl bg-ink-800/70 p-4 text-xs text-fog-100">
              {data?.raw_json ? JSON.stringify(data.raw_json, null, 2) : 'No data'}
            </pre>
          </details>
        </div>
    </div>
  )
}

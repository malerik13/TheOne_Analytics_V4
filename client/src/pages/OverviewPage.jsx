import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { addDays, format, subDays } from 'date-fns'
import { ArrowDownRight, ArrowUpRight, Minus, RefreshCw } from 'lucide-react'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8002'
const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const formatPercent = (value) => {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—'
  }
  const pct = value * 100
  const abs = Math.abs(pct)
  const decimals = abs < 1 ? 4 : 2
  return `${pct.toFixed(decimals)}%`
}

const formatNumber = (value) => {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—'
  }
  return new Intl.NumberFormat('en-US').format(value)
}

const formatLatency = (value) => {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—'
  }
  return `${Math.round(value)} ms`
}

const formatCurrency = (value) => {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return '—'
  }
  return currencyFormatter.format(value)
}

const statusForDelta = (delta) => {
  if (delta === null || delta === undefined || Number.isNaN(delta)) {
    return {
      label: 'New Data',
      tone: 'bg-slate-700/40 text-fog-200 border border-slate-600/50',
      icon: <Minus className="h-4 w-4" />,
    }
  }
  if (delta > 0.05) {
    return {
      label: 'Improved',
      tone: 'bg-emerald-500/15 text-emerald-200 border border-emerald-400/40',
      icon: <ArrowDownRight className="h-4 w-4" />,
    }
  }
  if (delta < -0.05) {
    return {
      label: 'Worsened',
      tone: 'bg-rose-500/15 text-rose-200 border border-rose-400/40',
      icon: <ArrowUpRight className="h-4 w-4" />,
    }
  }
  return {
    label: 'Stable',
    tone: 'bg-slate-500/20 text-fog-200 border border-slate-500/40',
    icon: <Minus className="h-4 w-4" />,
  }
}

const defaultPeriods = () => {
  const today = new Date()
  const periodAEnd = format(today, 'yyyy-MM-dd')
  const periodAStart = format(subDays(today, 2), 'yyyy-MM-dd')
  const periodBEnd = format(subDays(today, 3), 'yyyy-MM-dd')
  const periodBStart = format(subDays(today, 5), 'yyyy-MM-dd')
  return {
    periodA: { start: periodAStart, end: periodAEnd },
    periodB: { start: periodBStart, end: periodBEnd },
  }
}

const toStart = (dateStr) => new Date(`${dateStr}T00:00:00Z`)
const toEndExclusive = (dateStr) => addDays(new Date(`${dateStr}T00:00:00Z`), 1)

export function OverviewPage() {
  const defaults = useMemo(() => defaultPeriods(), [])
  const [periodA, setPeriodA] = useState(defaults.periodA)
  const [periodB, setPeriodB] = useState(defaults.periodB)
  const [isCompareMode, setIsCompareMode] = useState(false)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [sortConfig, setSortConfig] = useState({ key: null, direction: null })
  const navigate = useNavigate()

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const params = new URLSearchParams({
        period_a_start: toStart(periodA.start).toISOString(),
        period_a_end: toEndExclusive(periodA.end).toISOString(),
      })
      if (isCompareMode) {
        params.set('period_b_start', toStart(periodB.start).toISOString())
        params.set('period_b_end', toEndExclusive(periodB.end).toISOString())
      }
      const response = await fetch(
        `${API_BASE}/api/v4/pairs?${params.toString()}`
      )
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }
      const payload = await response.json()
      setData(payload)
    } catch {
      setError('Failed to load analytics data.')
    } finally {
      setLoading(false)
    }
  }, [periodA, periodB, isCompareMode])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const pairs = useMemo(() => data?.pairs ?? [], [data])

  const summary = useMemo(() => {
    const totalVol = pairs.reduce(
      (acc, pair) => acc + (pair.period_a?.volume_usd || 0),
      0
    )
    const totalOrders = pairs.reduce(
      (acc, pair) => acc + (pair.period_a?.total_orders || 0),
      0
    )
    const totalMarket = pairs.reduce(
      (acc, pair) => acc + (pair.period_a?.market_orders || 0),
      0
    )
    const totalLimit = pairs.reduce(
      (acc, pair) => acc + (pair.period_a?.limit_orders || 0),
      0
    )
    const totalAnomalies = pairs.reduce(
      (acc, pair) => acc + (pair.period_a?.anomaly_count || 0),
      0
    )
    return { totalVol, totalOrders, totalMarket, totalLimit, totalAnomalies }
  }, [pairs])

  const applySort = useCallback(
    (list) => {
      if (!sortConfig.key || !sortConfig.direction) return list
      const sorted = [...list].sort((a, b) => {
        const dir = sortConfig.direction === 'asc' ? 1 : -1
        const av = a[sortConfig.key]
        const bv = b[sortConfig.key]
        if (av == null && bv == null) return 0
        if (av == null) return 1
        if (bv == null) return -1
        if (av < bv) return -1 * dir
        if (av > bv) return 1 * dir
        return 0
      })
      return sorted
    },
    [sortConfig]
  )

  const enrichedPairs = useMemo(() => {
    const items = pairs.map((pair) => {
      const current = pair.period_a || {}
      const base = pair.period_b || {}
      const displayWMean =
        current.miss_w_mean !== undefined && current.miss_w_mean !== null
          ? current.miss_w_mean * -1
          : null
      const displayWMeanBase =
        isCompareMode &&
        base.miss_w_mean !== undefined &&
        base.miss_w_mean !== null
          ? base.miss_w_mean * -1
          : null
      const displayWMeanDelta =
        isCompareMode && displayWMean != null && displayWMeanBase != null
          ? displayWMean - displayWMeanBase
          : null

      const displayP90 =
        current.miss_p90 !== undefined && current.miss_p90 !== null
          ? current.miss_p90 * -1
          : null
      const displayP90Base =
        isCompareMode &&
        base.miss_p90 !== undefined &&
        base.miss_p90 !== null
          ? base.miss_p90 * -1
          : null
      const displayP90Delta =
        isCompareMode && displayP90 != null && displayP90Base != null
          ? displayP90 - displayP90Base
          : null

      return {
        ...pair,
        current,
        base,
        displayWMean,
        displayWMeanBase,
        displayWMeanDelta,
        displayP90,
        displayP90Base,
        displayP90Delta,
        recommended_fee: current.recommended_fee ?? null,
        sortPair: pair.pair_key,
        sortOrders: current.total_orders ?? null,
        sortVolume: current.volume_usd ?? null,
        sortNegRate: current.neg_rate ?? null,
        sortP90: displayP90,
        sortWMean: displayWMean,
        sortLatency: current.avg_latency ?? null,
        sortStatusDelta: displayWMeanDelta,
        sortRecFee: current.recommended_fee ?? null,
      }
    })
    return applySort(items)
  }, [pairs, isCompareMode, applySort])

  const handleSort = (key) => {
    setSortConfig((prev) => {
      if (prev.key !== key) return { key, direction: 'asc' }
      if (prev.direction === 'asc') return { key, direction: 'desc' }
      if (prev.direction === 'desc') return { key: null, direction: null }
      return { key, direction: 'asc' }
    })
  }

  const sortIcon = (key) => {
    if (sortConfig.key !== key || !sortConfig.direction) return ''
    return sortConfig.direction === 'asc' ? '↑' : '↓'
  }

  return (
    <div className="min-h-screen px-6 py-8">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        <div className="grid gap-4 md:grid-cols-4">
          <div className="rounded-2xl border border-slate-700/60 bg-gradient-to-br from-ink-900/70 to-ink-800/60 p-4 shadow-glow">
            <p className="text-xs uppercase tracking-[0.2em] text-fog-400">Total Volume</p>
            <p className="mt-2 text-2xl font-semibold text-white">
              {formatCurrency(summary.totalVol)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-700/60 bg-gradient-to-br from-ink-900/70 to-ink-800/60 p-4 shadow-glow">
            <p className="text-xs uppercase tracking-[0.2em] text-fog-400">Total Orders</p>
            <p className="mt-2 text-2xl font-semibold text-white">
              {formatNumber(summary.totalOrders)}
            </p>
          </div>
          <div className="rounded-2xl border border-slate-700/60 bg-gradient-to-br from-ink-900/70 to-ink-800/60 p-4 shadow-glow">
            <p className="text-xs uppercase tracking-[0.2em] text-fog-400">Anomalies Found</p>
            <button
              onClick={() => navigate('/orders?filter=anomalies')}
              className="mt-2 text-left text-2xl font-semibold text-amber-200 underline-offset-4 hover:text-amber-100 hover:underline"
            >
              {formatNumber(summary.totalAnomalies)}
            </button>
          </div>
          <div className="rounded-2xl border border-slate-700/60 bg-gradient-to-br from-ink-900/70 to-ink-800/60 p-4 shadow-glow">
            <p className="text-xs uppercase tracking-[0.2em] text-fog-400">Market / Limit</p>
            <p className="mt-2 text-2xl font-semibold text-white">
              {formatNumber(summary.totalMarket)} / {formatNumber(summary.totalLimit)}
            </p>
          </div>
        </div>
        <header className="glass-panel grid-veil animate-rise rounded-3xl px-6 py-6 shadow-glow">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm uppercase tracking-[0.25em] text-fog-400">
                TheOne Solver Analytics Suite
              </p>
              <h1 className="mt-2 text-3xl font-semibold text-white">
                Execution Quality Compare
              </h1>
              <p className="mt-2 text-sm text-fog-200">
                Compare Last 3 Days vs Previous 3 Days using miss W-Mean and
                risk distribution.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="flex rounded-full border border-slate-600/60 bg-ink-900/60 p-1 text-sm font-medium text-fog-200">
                <button
                  onClick={() => setIsCompareMode(false)}
                  className={`rounded-full px-3 py-1 transition ${
                    !isCompareMode
                      ? 'bg-white text-ink-900 shadow'
                      : 'hover:text-white'
                  }`}
                >
                  Single
                </button>
                <button
                  onClick={() => setIsCompareMode(true)}
                  className={`rounded-full px-3 py-1 transition ${
                    isCompareMode
                      ? 'bg-white text-ink-900 shadow'
                      : 'hover:text-white'
                  }`}
                >
                  Compare
                </button>
              </div>
              <button
                onClick={fetchData}
                className="inline-flex items-center gap-2 rounded-full border border-tide-500/40 bg-tide-500/10 px-4 py-2 text-sm font-medium text-tide-200 transition hover:bg-tide-500/20"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                Refresh
              </button>
            </div>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            <div className="rounded-2xl border border-slate-700/60 bg-ink-900/60 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-fog-400">
                Period A (Current)
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <label className="flex flex-col gap-1 text-xs text-fog-400">
                  Start
                  <input
                    type="date"
                    value={periodA.start}
                    onChange={(event) =>
                      setPeriodA((prev) => ({
                        ...prev,
                        start: event.target.value,
                      }))
                    }
                    className="rounded-lg border border-slate-600/70 bg-ink-800 px-3 py-2 text-sm text-white"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-fog-400">
                  End
                  <input
                    type="date"
                    value={periodA.end}
                    onChange={(event) =>
                      setPeriodA((prev) => ({
                        ...prev,
                        end: event.target.value,
                      }))
                    }
                    className="rounded-lg border border-slate-600/70 bg-ink-800 px-3 py-2 text-sm text-white"
                  />
                </label>
              </div>
            </div>
            {isCompareMode && (
              <div className="rounded-2xl border border-slate-700/60 bg-ink-900/60 p-4">
                <p className="text-xs uppercase tracking-[0.2em] text-fog-400">
                  Period B (Baseline)
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <label className="flex flex-col gap-1 text-xs text-fog-400">
                    Start
                    <input
                      type="date"
                      value={periodB.start}
                      onChange={(event) =>
                        setPeriodB((prev) => ({
                          ...prev,
                          start: event.target.value,
                        }))
                      }
                      className="rounded-lg border border-slate-600/70 bg-ink-800 px-3 py-2 text-sm text-white"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs text-fog-400">
                    End
                    <input
                      type="date"
                      value={periodB.end}
                      onChange={(event) =>
                        setPeriodB((prev) => ({
                          ...prev,
                          end: event.target.value,
                        }))
                      }
                      className="rounded-lg border border-slate-600/70 bg-ink-800 px-3 py-2 text-sm text-white"
                    />
                  </label>
                </div>
              </div>
            )}
          </div>
        </header>

        <section className="glass-panel animate-rise rounded-3xl p-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-semibold text-white">Pairs Grid</h2>
              <p className="mt-1 text-sm text-fog-400">
                Miss W-Mean delta highlights execution drift between releases.
              </p>
            </div>
            {error && (
              <span className="rounded-full border border-rose-400/40 bg-rose-500/10 px-3 py-1 text-xs text-rose-100">
                {error}
              </span>
            )}
            {loading && (
              <span className="rounded-full border border-slate-600/50 bg-slate-600/20 px-3 py-1 text-xs text-fog-200">
                Loading...
              </span>
            )}
          </div>
          <div className="mt-6 overflow-x-auto">
            <table className="min-w-full border-separate border-spacing-y-3 text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.2em] text-fog-400">
                <tr>
                  <th
                    className="px-4 cursor-pointer select-none"
                    onClick={() => handleSort('sortPair')}
                  >
                    Pair {sortIcon('sortPair')}
                  </th>
                  {isCompareMode && (
                    <th
                      className="px-4 cursor-pointer select-none"
                      onClick={() => handleSort('sortStatusDelta')}
                    >
                      Status {sortIcon('sortStatusDelta')}
                    </th>
                  )}
                  <th
                    className="px-4 cursor-pointer select-none"
                    onClick={() => handleSort('sortOrders')}
                  >
                    Orders {sortIcon('sortOrders')}
                  </th>
                  <th
                    className="px-4 cursor-help select-none"
                    title="Source: the_one_core.orders. Sum of filled_value_usd."
                    onClick={() => handleSort('sortVolume')}
                  >
                    Vol ($) {sortIcon('sortVolume')}
                  </th>
                  <th
                    className="px-4 cursor-help select-none"
                    title="Source: public.enriched_quote_logs. % of orders where Execution < Estimate."
                    onClick={() => handleSort('sortNegRate')}
                  >
                    Neg Rate {sortIcon('sortNegRate')}
                  </th>
                  <th
                    className="px-4 cursor-help select-none"
                    title="Source: public.enriched_quote_logs. 90th Percentile of (Exec - Est) / Est."
                    onClick={() => handleSort('sortP90')}
                  >
                    Miss P90 {sortIcon('sortP90')}
                  </th>
                  <th
                    className="px-4 cursor-help select-none"
                    title="Средневзвешенное отклонение исполнения от прогноза. Формула: Σ (Volume_usd * (Target - Executed) / Target) / Total_Volume"
                    onClick={() => handleSort('sortWMean')}
                  >
                    Miss W-Mean {sortIcon('sortWMean')}
                  </th>
                  <th
                    className="px-4 cursor-pointer select-none"
                    onClick={() => handleSort('sortLatency')}
                    title="P90 latency from enriched logs"
                  >
                    P90 Latency {sortIcon('sortLatency')}
                  </th>
                  <th
                    className="px-4 cursor-pointer select-none"
                    onClick={() => handleSort('sortRecFee')}
                    title="Рекомендованная комиссия на основе риска (P90 Latency + 10% буфер). Позволяет покрыть убытки в 90% случаев."
                  >
                    Rec. Fee {sortIcon('sortRecFee')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {enrichedPairs.map((pair) => {
                  const {
                    current,
                    displayWMean,
                    displayWMeanDelta,
                    displayP90,
                    displayP90Delta,
                    recommended_fee,
                  } = pair
                  const status = statusForDelta(displayWMeanDelta)
                  const slug = `${pair.asset_in}-${pair.asset_out}`
                  return (
                    <tr
                      key={pair.pair_key}
                      className="rounded-2xl bg-ink-900/70 transition hover:bg-ink-800/80"
                    >
                      <td className="px-4 py-4 text-base font-semibold text-white">
                        <Link
                          to={`/pair/${slug}`}
                          className="inline-flex items-center gap-2 rounded-lg px-2 py-1 transition hover:bg-ink-800"
                        >
                          {pair.asset_in} → {pair.asset_out}
                        </Link>
                      </td>
                      {isCompareMode && (
                        <td className="px-4 py-4">
                          <span
                            className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-medium ${status.tone}`}
                          >
                            {status.icon}
                            {status.label}
                          </span>
                        </td>
                      )}
                      <td className="px-4 py-4 text-fog-200">
                        {formatNumber(current.total_orders)}
                      </td>
                      <td className="px-4 py-4 text-fog-200">
                        {formatCurrency(current.volume_usd)}
                      </td>
                      <td className="px-4 py-4 text-fog-200">
                        {formatPercent(current.neg_rate)}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-col">
                          <span
                            className={
                              displayP90 == null
                                ? 'text-fog-200'
                                : displayP90 > 0
                                  ? 'text-emerald-400'
                                  : 'text-rose-400'
                            }
                          >
                            {formatPercent(displayP90)}
                          </span>
                          {isCompareMode && (
                            <span
                              className={`text-xs ${
                                displayP90Delta == null
                                  ? 'text-fog-400'
                                  : displayP90Delta > 0
                                    ? 'text-emerald-400'
                                    : 'text-rose-400'
                              }`}
                            >
                              {displayP90Delta == null
                                ? '(—)'
                                : `(${formatPercent(displayP90Delta)})`}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-col">
                          <span
                            className={
                              displayWMean == null
                                ? 'text-fog-100'
                                : displayWMean > 0
                                  ? 'text-emerald-400'
                                  : 'text-rose-400'
                            }
                          >
                            {formatPercent(displayWMean)}
                          </span>
                          {isCompareMode && (
                            <span
                              className={`text-xs ${
                                displayWMeanDelta == null
                                  ? 'text-fog-400'
                                  : displayWMeanDelta > 0
                                    ? 'text-emerald-400'
                                    : 'text-rose-400'
                              }`}
                            >
                              {displayWMeanDelta == null
                                ? '(—)'
                                : `(${formatPercent(displayWMeanDelta)})`}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-4 text-fog-200">
                        {formatLatency(current.avg_latency)}
                      </td>
                      <td className="px-4 py-4">
                        <span
                          className={
                            recommended_fee != null
                              ? recommended_fee > 0.005
                                ? 'text-amber-300'
                                : 'text-fog-100'
                              : 'text-fog-400'
                          }
                        >
                          {formatPercent(recommended_fee)}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  )
}

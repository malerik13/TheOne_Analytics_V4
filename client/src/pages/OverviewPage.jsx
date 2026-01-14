import { useCallback, useEffect, useMemo, useState } from 'react'
import { addDays, format, subDays } from 'date-fns'
import { RefreshCw } from 'lucide-react'
import { KpiHeader } from '../components/KpiHeader'
import { PairsGrid } from '../components/PairsGrid'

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

const defaultPeriods = () => {
  const today = new Date()
  const periodBEnd = format(today, 'yyyy-MM-dd')
  const periodBStart = format(subDays(today, 2), 'yyyy-MM-dd')
  const periodAEnd = format(subDays(today, 3), 'yyyy-MM-dd')
  const periodAStart = format(subDays(today, 5), 'yyyy-MM-dd')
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
  }, [periodA.start, periodA.end, periodB.start, periodB.end, isCompareMode])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const pairs = useMemo(() => data?.pairs ?? [], [data])

  const summary = useMemo(() => {
    let totalVol = 0
    let volCount = 0
    let totalNetProfit = 0
    let profitCount = 0
    let latencySum = 0
    let latencyCount = 0

    pairs.forEach((pair) => {
      const current = isCompareMode ? (pair.period_b || {}) : (pair.period_a || {})
      const volume = Number(current.volume_usd)
      if (!Number.isNaN(volume)) {
        totalVol += volume
        volCount += 1
      }
      const netProfit = Number(current.net_profit_usd)
      if (!Number.isNaN(netProfit)) {
        totalNetProfit += netProfit
        profitCount += 1
      }
      const latency = Number(current.p90_latency)
      if (!Number.isNaN(latency)) {
        latencySum += latency
        latencyCount += 1
      }
    })

    return {
      totalVol: volCount ? totalVol : null,
      totalNetProfit: profitCount ? totalNetProfit : null,
      avgLatency: latencyCount ? latencySum / latencyCount : null,
    }
  }, [pairs])

  const kpiMetrics = useMemo(
    () => ({
      totalVolume: summary.totalVol,
      totalVolumeLabel: formatCurrency(summary.totalVol),
      netProfit: summary.totalNetProfit,
      netProfitLabel: formatCurrency(summary.totalNetProfit),
      avgLatency: summary.avgLatency,
      avgLatencyLabel: formatLatency(summary.avgLatency),
    }),
    [summary]
  )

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
      const current = isCompareMode ? (pair.period_b || {}) : (pair.period_a || {})
      const base = pair.period_a || {}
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
        sortLatency: current.p90_latency ?? null,
        sortProfit: current.net_profit_usd ?? null,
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
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
      <KpiHeader metrics={kpiMetrics} />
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
              Compare Baseline (A) vs Current (B) to see the effect of recent changes.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex rounded-full border border-slate-600/60 bg-ink-900/60 p-1 text-sm font-medium text-fog-200">
              <button
                onClick={() => setIsCompareMode(false)}
                className={`rounded-full px-3 py-1 transition ${!isCompareMode
                  ? 'bg-white text-ink-900 shadow'
                  : 'hover:text-white'
                  }`}
              >
                Single
              </button>
              <button
                onClick={() => setIsCompareMode(true)}
                className={`rounded-full px-3 py-1 transition ${isCompareMode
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
        <div className="mt-6 flex flex-wrap gap-4">
          <div className="w-fit rounded-2xl border border-slate-700/60 bg-ink-900/60 p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-fog-400">
              Period A (Baseline)
            </p>
            <div className="mt-3 flex items-center gap-3">
              <label className="flex flex-col gap-1 text-xs text-fog-400">
                <span className="sr-only">Start Date</span>
                <input
                  type="date"
                  value={periodA.start}
                  onChange={(event) =>
                    setPeriodA((prev) => ({
                      ...prev,
                      start: event.target.value,
                    }))
                  }
                  className="rounded-lg border border-slate-600/70 bg-ink-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-fog-400">
                <span className="sr-only">End Date</span>
                <input
                  type="date"
                  value={periodA.end}
                  onChange={(event) =>
                    setPeriodA((prev) => ({
                      ...prev,
                      end: event.target.value,
                    }))
                  }
                  className="rounded-lg border border-slate-600/70 bg-ink-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
              </label>
            </div>
          </div>
          {isCompareMode && (
            <div className="w-fit rounded-2xl border border-slate-700/60 bg-ink-900/60 p-4 animate-in fade-in slide-in-from-left-4 duration-300">
              <p className="text-xs uppercase tracking-[0.2em] text-fog-400">
                Period B (Current)
              </p>
              <div className="mt-3 flex items-center gap-3">
                <label className="flex flex-col gap-1 text-xs text-fog-400">
                  <span className="sr-only">Start Date</span>
                  <input
                    type="date"
                    value={periodB.start}
                    onChange={(event) =>
                      setPeriodB((prev) => ({
                        ...prev,
                        start: event.target.value,
                      }))
                    }
                    className="rounded-lg border border-slate-600/70 bg-ink-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-primary/50"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-fog-400">
                  <span className="sr-only">End Date</span>
                  <input
                    type="date"
                    value={periodB.end}
                    onChange={(event) =>
                      setPeriodB((prev) => ({
                        ...prev,
                        end: event.target.value,
                      }))
                    }
                    className="rounded-lg border border-slate-600/70 bg-ink-800 px-3 py-2 text-sm text-white focus:outline-none focus:ring-1 focus:ring-primary/50"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      </header>

      <PairsGrid
        pairs={enrichedPairs}
        isCompareMode={isCompareMode}
        sortIcon={sortIcon}
        onSort={handleSort}
        formatNumber={formatNumber}
        formatCurrency={formatCurrency}
        formatPercent={formatPercent}
        formatLatency={formatLatency}
        error={error}
        loading={loading}
      />
    </div>
  )
}

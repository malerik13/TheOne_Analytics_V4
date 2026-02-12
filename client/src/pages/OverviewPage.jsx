import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { addDays, format, subDays } from 'date-fns'
import { RefreshCw } from 'lucide-react'
import { KpiHeader } from '../components/KpiHeader'
import { PairsGrid } from '../components/PairsGrid'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  applyServerSemantics,
  formatDeltaDisplay,
  formatMetric,
  getDeltaDisplay,
  getDeltaTone,
  getDisplay,
} from '@/metrics/metricsConfig'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8002'
const VENUE_LIMIT = 20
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

const isValidDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

const readDateParam = (params, key, fallback) => {
  const value = params.get(key)
  return isValidDate(value) ? value : fallback
}

const readMockRanges = () => {
  if (typeof window === 'undefined') return null
  const snapshot = window.__theoneMockSnapshot
  const current = snapshot?.range_current
  const baseline = snapshot?.range_baseline
  const currentStart = typeof current?.start === 'string' ? current.start.slice(0, 10) : null
  const currentEnd = typeof current?.end === 'string' ? current.end.slice(0, 10) : null
  const baselineStart = typeof baseline?.start === 'string' ? baseline.start.slice(0, 10) : null
  const baselineEnd = typeof baseline?.end === 'string' ? baseline.end.slice(0, 10) : null
  if (!currentStart || !currentEnd || !baselineStart || !baselineEnd) return null
  return {
    periodA: { start: currentStart, end: currentEnd },
    periodB: { start: baselineStart, end: baselineEnd },
  }
}

const defaultPeriods = () => {
  const mockRanges = readMockRanges()
  if (mockRanges) {
    return mockRanges
  }
  const today = new Date()
  const periodAEnd = format(today, 'yyyy-MM-dd')
  const periodAStart = format(subDays(today, 30), 'yyyy-MM-dd')
  const periodBEnd = format(subDays(today, 31), 'yyyy-MM-dd')
  const periodBStart = format(subDays(today, 61), 'yyyy-MM-dd')
  return {
    periodA: { start: periodAStart, end: periodAEnd },
    periodB: { start: periodBStart, end: periodBEnd },
  }
}

const toStart = (dateStr) => new Date(`${dateStr}T00:00:00Z`)
const toEndExclusive = (dateStr) => addDays(new Date(`${dateStr}T00:00:00Z`), 1)

export function OverviewPage({ showNetProfit = false }) {
  const defaults = useMemo(() => defaultPeriods(), [])
  const [searchParams, setSearchParams] = useSearchParams()

  const initialParams = useMemo(() => {
    const periodA = {
      start: readDateParam(searchParams, 'a_start', defaults.periodA.start),
      end: readDateParam(searchParams, 'a_end', defaults.periodA.end),
    }
    const periodB = {
      start: readDateParam(searchParams, 'b_start', defaults.periodB.start),
      end: readDateParam(searchParams, 'b_end', defaults.periodB.end),
    }
    const compare = searchParams.get('compare') === '1'
    return { periodA, periodB, compare }
  }, [searchParams, defaults])

  const [periodA, setPeriodA] = useState(() => initialParams.periodA)
  const [periodB, setPeriodB] = useState(() => initialParams.periodB)
  const [isCompareMode, setIsCompareMode] = useState(() => initialParams.compare)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [sortConfig, setSortConfig] = useState({ key: null, direction: null })
  const [showAnomaliesOnly, setShowAnomaliesOnly] = useState(false)
  const [venuesData, setVenuesData] = useState(null)
  const [venuesLoading, setVenuesLoading] = useState(false)
  const [venuesError, setVenuesError] = useState(null)
  const [venueSort, setVenueSort] = useState({
    key: 'volume_usd',
    direction: 'desc',
  })
  const prevCompareRef = useRef(false)
  const pairsReqIdRef = useRef(0)
  const pairsAbortRef = useRef(null)

  useEffect(() => {
    if (!showNetProfit && sortConfig.key === 'sortProfit') {
      setSortConfig({ key: null, direction: null })
    }
  }, [showNetProfit, sortConfig.key])

  useEffect(() => {
    return () => {
      pairsAbortRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    setPeriodA((prev) =>
      prev.start === initialParams.periodA.start && prev.end === initialParams.periodA.end
        ? prev
        : initialParams.periodA
    )
    setPeriodB((prev) =>
      prev.start === initialParams.periodB.start && prev.end === initialParams.periodB.end
        ? prev
        : initialParams.periodB
    )
    setIsCompareMode((prev) =>
      prev === initialParams.compare ? prev : initialParams.compare
    )
  }, [initialParams])

  useEffect(() => {
    const wasCompareMode = prevCompareRef.current
    if (!wasCompareMode && isCompareMode) {
      const aTs = Date.parse(`${periodA.start}T00:00:00Z`)
      const bTs = Date.parse(`${periodB.start}T00:00:00Z`)
      if (Number.isFinite(aTs) && Number.isFinite(bTs) && aTs > bTs) {
        setPeriodA(periodB)
        setPeriodB(periodA)
      }
    }
    prevCompareRef.current = isCompareMode
  }, [isCompareMode, periodA, periodB])

  useEffect(() => {
    const nextParams = new URLSearchParams()
    nextParams.set('a_start', periodA.start)
    nextParams.set('a_end', periodA.end)
    if (isCompareMode) {
      nextParams.set('compare', '1')
      nextParams.set('b_start', periodB.start)
      nextParams.set('b_end', periodB.end)
    }
    if (nextParams.toString() !== searchParams.toString()) {
      setSearchParams(nextParams, { replace: true })
    }
  }, [
    periodA.start,
    periodA.end,
    periodB.start,
    periodB.end,
    isCompareMode,
    searchParams,
    setSearchParams,
  ])

  const fetchData = useCallback(async () => {
    const reqId = ++pairsReqIdRef.current
    pairsAbortRef.current?.abort()
    const controller = new AbortController()
    pairsAbortRef.current = controller
    setLoading(true)
    setError(null)
    setData(null)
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
        `${API_BASE}/api/v4/pairs?${params.toString()}`,
        { signal: controller.signal }
      )
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }
      const payload = await response.json()
      if (reqId !== pairsReqIdRef.current) return
      setData(payload)
      applyServerSemantics(payload?.meta)
    } catch (err) {
      if (err?.name === 'AbortError') return
      if (reqId !== pairsReqIdRef.current) return
      setError('Failed to load analytics data.')
    } finally {
      if (reqId === pairsReqIdRef.current) {
        setLoading(false)
      }
    }
  }, [periodA.start, periodA.end, periodB.start, periodB.end, isCompareMode])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const fetchVenues = useCallback(async () => {
    setVenuesLoading(true)
    setVenuesError(null)
    setVenuesData(null)
    try {
      const params = new URLSearchParams()
      let endpoint = ''
      if (isCompareMode) {
        params.set('period_a_start', toStart(periodA.start).toISOString())
        params.set('period_a_end', toEndExclusive(periodA.end).toISOString())
        params.set('period_b_start', toStart(periodB.start).toISOString())
        params.set('period_b_end', toEndExclusive(periodB.end).toISOString())
        params.set('limit', String(VENUE_LIMIT))
        endpoint = `${API_BASE}/api/v4/venues/compare?${params.toString()}`
      } else {
        params.set('period_start', toStart(periodA.start).toISOString())
        params.set('period_end', toEndExclusive(periodA.end).toISOString())
        params.set('limit', String(VENUE_LIMIT))
        endpoint = `${API_BASE}/api/v4/venues?${params.toString()}`
      }
      const response = await fetch(endpoint)
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }
      const payload = await response.json()
      setVenuesData(payload)
    } catch {
      setVenuesError('Failed to load venues summary.')
    } finally {
      setVenuesLoading(false)
    }
  }, [periodA.start, periodA.end, periodB.start, periodB.end, isCompareMode])

  useEffect(() => {
    fetchVenues()
  }, [fetchVenues])

  const pairs = useMemo(() => data?.pairs ?? [], [data])

  const summary = useMemo(() => {
    let totalVol = 0
    let volCount = 0
    let totalNetProfit = 0
    let profitCount = 0
    let latencySum = 0
    let latencyCount = 0
    let anomalyCount = 0
    let totalOrders = 0
    let marketOrders = 0
    let limitOrders = 0

    const addTotals = (row) => {
      if (!row) return
      const volume = Number(row.volume_usd)
      if (!Number.isNaN(volume)) {
        totalVol += volume
        volCount += 1
      }
      const netProfit = Number(row.net_profit_usd)
      if (!Number.isNaN(netProfit)) {
        totalNetProfit += netProfit
        profitCount += 1
      }
      const orders = Number(row.total_orders)
      if (!Number.isNaN(orders)) {
        totalOrders += orders
      }
      const market = Number(row.market_orders)
      if (!Number.isNaN(market)) {
        marketOrders += market
      }
      const limit = Number(row.limit_orders)
      if (!Number.isNaN(limit)) {
        limitOrders += limit
      }
    }

    pairs.forEach((pair) => {
      const current = isCompareMode ? (pair.period_b || {}) : (pair.period_a || {})
      const base = isCompareMode ? (pair.period_a || {}) : null

      addTotals(current)

      const latency = Number(current.p90_latency)
      if (!Number.isNaN(latency)) {
        latencySum += latency
        latencyCount += 1
      }
      const isAnomaly = Boolean(current?.is_anomaly) || Boolean(base?.is_anomaly)
      if (isAnomaly) {
        anomalyCount += 1
      }
    })

    return {
      totalVol: volCount ? totalVol : null,
      totalNetProfit: profitCount ? totalNetProfit : null,
      avgLatency: latencyCount ? latencySum / latencyCount : null,
      anomalyCount,
      totalOrders,
      marketOrders,
      limitOrders,
    }
  }, [pairs, isCompareMode])

  const kpiMetrics = useMemo(
    () => ({
      totalVolume: summary.totalVol,
      totalVolumeLabel: formatCurrency(summary.totalVol),
      netProfit: summary.totalNetProfit,
      netProfitLabel: formatCurrency(summary.totalNetProfit),
      avgLatency: summary.avgLatency,
      avgLatencyLabel: formatLatency(summary.avgLatency),
      anomalyCount: summary.anomalyCount,
      totalOrders: summary.totalOrders,
      marketOrders: summary.marketOrders,
      limitOrders: summary.limitOrders,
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
    let items = pairs.map((pair) => {
      const current = isCompareMode ? (pair.period_b || {}) : (pair.period_a || {})
      const base = pair.period_a || {}
      const displayWMean =
        getDisplay('miss_w_mean', current.miss_w_mean)
      const displayWMeanBase = isCompareMode
        ? getDisplay('miss_w_mean', base.miss_w_mean)
        : null
      const displayWMeanDelta = isCompareMode
        ? getDeltaDisplay('miss_w_mean', base.miss_w_mean, current.miss_w_mean)
        : null

      const displayP90 = getDisplay('miss_p90', current.miss_p90)
      const displayP90Base = isCompareMode
        ? getDisplay('miss_p90', base.miss_p90)
        : null
      const displayP90Delta = isCompareMode
        ? getDeltaDisplay('miss_p90', base.miss_p90, current.miss_p90)
        : null
      const displayLatency = getDisplay('p90_latency', current.p90_latency)
      const displayLatencyDelta = isCompareMode
        ? getDeltaDisplay('p90_latency', base.p90_latency, current.p90_latency)
        : null
      const profitValue = Number(current.net_profit_usd)
      const sortProfit = Number.isNaN(profitValue) ? null : profitValue

      const currentAnomaly = Boolean(current?.is_anomaly)
      const baseAnomaly = isCompareMode ? Boolean(base?.is_anomaly) : false
      const isAnomaly = currentAnomaly || baseAnomaly
      const currentReasons = Array.isArray(current?.anomaly_reasons)
        ? current.anomaly_reasons
        : []
      const baseReasons = isCompareMode && Array.isArray(base?.anomaly_reasons)
        ? base.anomaly_reasons
        : []
      const anomalyReasons = isCompareMode
        ? Array.from(new Set([...currentReasons, ...baseReasons]))
        : currentReasons

      const volumeValue = Number(current.volume_usd)
      const sortVolume = Number.isNaN(volumeValue) ? null : volumeValue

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
        displayLatency,
        displayLatencyDelta,
        recommended_fee: current.recommended_fee ?? null,
        is_anomaly: isAnomaly,
        anomaly_reasons: anomalyReasons,
        sortPair: pair.pair_key,
        sortOrders: current.total_orders ?? null,
        sortVolume,
        sortNegRate: current.neg_rate ?? null,
        sortP90: displayP90,
        sortWMean: displayWMean,
        sortLatency: displayLatency ?? null,
        sortProfit,
        sortStatusDelta: displayWMeanDelta,
        sortRecFee: current.recommended_fee ?? null,
        sortFeeRoom: current.fee_room_gap_percent ?? null,
        sortDomVenue: current.dominant_venue ?? 'UNKNOWN',
        sortVenueShare: current.dominant_venue_share ?? null,
      }
    })

    return applySort(items)
  }, [pairs, isCompareMode, applySort])

  const venueRows = useMemo(() => {
    const rows = Array.isArray(venuesData?.venues) ? [...venuesData.venues] : []
    if (!venueSort.key || !venueSort.direction) {
      return rows
    }
    const dir = venueSort.direction === 'asc' ? 1 : -1
    rows.sort((a, b) => {
      const currentA = isCompareMode ? a?.period_b : a
      const currentB = isCompareMode ? b?.period_b : b
      const av = venueSort.key === 'venue' ? a?.venue : currentA?.[venueSort.key]
      const bv = venueSort.key === 'venue' ? b?.venue : currentB?.[venueSort.key]
      if (av == null && bv == null) return 0
      if (av == null) return 1
      if (bv == null) return -1
      if (typeof av === 'string' || typeof bv === 'string') {
        return String(av).localeCompare(String(bv)) * dir
      }
      return (Number(av) - Number(bv)) * dir
    })
    return rows
  }, [venuesData, venueSort, isCompareMode])

  const pairLinkParams = useMemo(() => {
    const params = new URLSearchParams()
    params.set('a_start', periodA.start)
    params.set('a_end', periodA.end)
    if (isCompareMode) {
      params.set('compare', '1')
      params.set('b_start', periodB.start)
      params.set('b_end', periodB.end)
    }
    return params.toString()
  }, [periodA.start, periodA.end, periodB.start, periodB.end, isCompareMode])

  const venuesPeriod = useMemo(() => {
    const current = isCompareMode ? periodB : periodA
    return {
      start: toStart(current.start).toISOString(),
      end: toEndExclusive(current.end).toISOString(),
    }
  }, [isCompareMode, periodA.start, periodA.end, periodB.start, periodB.end])

  const handleSort = (key) => {
    setSortConfig((prev) => {
      if (prev.key !== key) return { key, direction: 'asc' }
      if (prev.direction === 'asc') return { key, direction: 'desc' }
      if (prev.direction === 'desc') return { key: null, direction: null }
      return { key, direction: 'asc' }
    })
  }

  const handleVenueSort = (key) => {
    setVenueSort((prev) => {
      if (prev.key !== key) {
        return { key, direction: key === 'venue' ? 'asc' : 'desc' }
      }
      if (prev.direction === 'asc') return { key, direction: 'desc' }
      if (prev.direction === 'desc') return { key: null, direction: null }
      return { key, direction: 'asc' }
    })
  }

  const sortIcon = (key) => {
    if (sortConfig.key !== key || !sortConfig.direction) return ''
    return sortConfig.direction === 'asc' ? '↑' : '↓'
  }

  const venueSortIcon = (key) => {
    if (venueSort.key !== key || !venueSort.direction) return ''
    return venueSort.direction === 'asc' ? '↑' : '↓'
  }

  const handleAnomaliesClick = () => {
    setShowAnomaliesOnly((prev) => !prev)
  }

  return (
    <div className="flex w-full flex-col gap-6">
      {loading ? (
        <div
          className={`grid gap-4 md:grid-cols-2 ${showNetProfit ? 'lg:grid-cols-4' : 'lg:grid-cols-3'}`}
        >
          {Array.from({ length: showNetProfit ? 4 : 3 }).map((_, index) => (
            <Card key={`kpi-skeleton-${index}`} className="border-border/60 bg-card/90">
              <CardHeader className="pb-2">
                <Skeleton className="h-3 w-20" />
              </CardHeader>
              <CardContent>
                <Skeleton className="h-6 w-24" />
                <Skeleton className="mt-2 h-3 w-28" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <KpiHeader
          metrics={kpiMetrics}
          onAnomaliesClick={handleAnomaliesClick}
          showNetProfit={showNetProfit}
        />
      )}
      <header className="glass-panel grid-veil animate-rise rounded-3xl px-6 py-6 shadow-glow">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.25em] text-muted-foreground">
              TheOne Solver Analytics Suite
            </p>
            <h1 className="mt-2 text-3xl font-semibold text-foreground">
              Execution Quality Compare
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Compare Baseline (A) vs Current (B) to see the effect of recent changes.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex rounded-full border border-border/60 bg-card/60 p-1 text-sm font-medium text-muted-foreground">
              <button
                onClick={() => setIsCompareMode(false)}
                className={`rounded-full px-3 py-1 transition ${!isCompareMode
                    ? 'bg-foreground text-background shadow'
                    : 'hover:text-foreground'
                  }`}
              >
                Single
              </button>
              <button
                onClick={() => setIsCompareMode(true)}
                className={`rounded-full px-3 py-1 transition ${isCompareMode
                    ? 'bg-foreground text-background shadow'
                    : 'hover:text-foreground'
                  }`}
              >
                Compare
              </button>
            </div>
            <button
              onClick={fetchData}
              className="inline-flex items-center gap-2 rounded-full border border-secondary/40 bg-secondary/10 px-4 py-2 text-sm font-medium text-secondary transition hover:bg-secondary/20"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-4">
          <div className="w-fit rounded-2xl border border-border/60 bg-card/60 p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
              Period A (Baseline)
            </p>
            <div className="mt-3 flex items-center gap-3">
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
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
                  className="rounded-lg border border-border/70 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
              </label>
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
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
                  className="rounded-lg border border-border/70 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
              </label>
            </div>
          </div>
          {isCompareMode && (
            <div className="w-fit rounded-2xl border border-border/60 bg-card/60 p-4 animate-in fade-in slide-in-from-left-4 duration-300">
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                Period B (Current)
              </p>
              <div className="mt-3 flex items-center gap-3">
                <label className="flex flex-col gap-1 text-xs text-muted-foreground">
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
                    className="rounded-lg border border-border/70 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs text-muted-foreground">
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
                    className="rounded-lg border border-border/70 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                  />
                </label>
              </div>
            </div>
          )}
        </div>
      </header>

      <PairsGrid
        pairs={loading ? [] : enrichedPairs}
        isCompareMode={isCompareMode}
        sortIcon={sortIcon}
        onSort={handleSort}
        formatNumber={formatNumber}
        formatPercent={formatPercent}
        formatLatency={formatLatency}
        error={loading ? null : error}
        loading={loading}
        showAnomaliesOnly={showAnomaliesOnly}
        pairLinkParams={pairLinkParams}
        venuesPeriodStart={venuesPeriod.start}
        venuesPeriodEnd={venuesPeriod.end}
        showNetProfit={showNetProfit}
      />
      <Card className="border-border/60 bg-card/90 shadow-sm">
        <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle className="text-xl">Venues Summary</CardTitle>
          </div>
          {!loading && venuesError && (
            <p className="text-xs font-semibold text-destructive">{venuesError}</p>
          )}
        </CardHeader>
        <CardContent>
          {loading || venuesLoading ? (
            <div className="rounded-2xl border border-border/60 bg-muted/30 px-4 py-6 text-sm text-muted-foreground">
              Loading venues summary...
            </div>
          ) : venueRows.length === 0 ? (
            <div className="rounded-2xl border border-border/60 bg-muted/30 px-4 py-6 text-sm text-muted-foreground">
              No venues found for this period.
            </div>
          ) : (
            <Table className="table-auto">
              <TableHeader className="sticky top-0 z-10 bg-card/95 backdrop-blur">
                <TableRow className="border-border/60">
                  <TableHead>
                    <button
                      type="button"
                      onClick={() => handleVenueSort('venue')}
                      className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground transition hover:text-foreground"
                    >
                      <span>Venue</span>
                      <span className="text-[10px] text-muted-foreground">
                        {venueSortIcon('venue')}
                      </span>
                    </button>
                  </TableHead>
                  <TableHead className="text-right">
                    <button
                      type="button"
                      onClick={() => handleVenueSort('total_orders')}
                      className="inline-flex items-center justify-end gap-1 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground transition hover:text-foreground"
                    >
                      <span>Orders</span>
                      <span className="text-[10px] text-muted-foreground">
                        {venueSortIcon('total_orders')}
                      </span>
                    </button>
                  </TableHead>
                  <TableHead className="text-right">
                    <button
                      type="button"
                      onClick={() => handleVenueSort('match_count')}
                      className="inline-flex items-center justify-end gap-1 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground transition hover:text-foreground"
                    >
                      <span>Matches</span>
                      <span className="text-[10px] text-muted-foreground">
                        {venueSortIcon('match_count')}
                      </span>
                    </button>
                  </TableHead>
                  <TableHead className="text-right">
                    <button
                      type="button"
                      onClick={() => handleVenueSort('volume_usd')}
                      className="inline-flex items-center justify-end gap-1 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground transition hover:text-foreground"
                    >
                      <span>Volume</span>
                      <span className="text-[10px] text-muted-foreground">
                        {venueSortIcon('volume_usd')}
                      </span>
                    </button>
                  </TableHead>
                  <TableHead className="text-right">
                    <button
                      type="button"
                      onClick={() => handleVenueSort('volume_share')}
                      className="inline-flex items-center justify-end gap-1 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground transition hover:text-foreground"
                    >
                      <span>Share</span>
                      <span className="text-[10px] text-muted-foreground">
                        {venueSortIcon('volume_share')}
                      </span>
                    </button>
                  </TableHead>
                  <TableHead className="text-right">
                    <button
                      type="button"
                      onClick={() => handleVenueSort('p90_latency')}
                      className="inline-flex items-center justify-end gap-1 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground transition hover:text-foreground"
                    >
                      <span>P90 Latency</span>
                      <span className="text-[10px] text-muted-foreground">
                        {venueSortIcon('p90_latency')}
                      </span>
                    </button>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {venueRows.map((row) => {
                  const current = isCompareMode ? row?.period_b : row
                  const base = isCompareMode ? row?.period_a : null
                  const venueLabel = row?.venue ?? 'UNKNOWN'
                  return (
                    <TableRow key={venueLabel} className="border-border/60">
                      <TableCell className="text-sm font-semibold text-foreground">
                        {venueLabel}
                      </TableCell>
                      <TableCell className="text-right text-sm text-foreground">
                        {formatNumber(current?.total_orders)}
                      </TableCell>
                      <TableCell className="text-right text-sm text-foreground">
                        {formatNumber(current?.match_count)}
                      </TableCell>
                      <TableCell className="text-right text-sm text-foreground">
                        {formatMetric('volume_usd', current?.volume_usd)}
                      </TableCell>
                      <TableCell className="text-right text-sm text-foreground">
                        {formatPercent(current?.volume_share)}
                      </TableCell>
                      <TableCell className="text-right text-sm text-foreground">
                        <div className="flex flex-col items-end">
                          <span>{formatMetric('p90_latency', current?.p90_latency)}</span>
                          {isCompareMode && (
                            <span
                              className={`text-xs ${getDeltaTone(
                                'p90_latency',
                                base?.p90_latency,
                                current?.p90_latency
                              )}`}
                            >
                              {formatDeltaDisplay(
                                'p90_latency',
                                base?.p90_latency,
                                current?.p90_latency
                              )}
                            </span>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

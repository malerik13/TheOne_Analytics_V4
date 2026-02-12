import { addDays, format, subDays } from 'date-fns'
import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ChevronDown, ChevronLeft, ChevronRight, Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { fetchLive } from '@/lib/liveFetch'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8002'
const PAGE_SIZE = 50

const readMockRangeCurrent = () => {
  if (typeof window === 'undefined') return null
  const range = window.__theoneMockSnapshot?.range_current
  const start = typeof range?.start === 'string' ? range.start.slice(0, 10) : null
  const end = typeof range?.end === 'string' ? range.end.slice(0, 10) : null
  if (!start || !end) return null
  return { start, end }
}

const defaultRange = () => {
  const mockRange = readMockRangeCurrent()
  if (mockRange) {
    return mockRange
  }
  const today = new Date()
  const start = subDays(today, 30)
  return {
    start: format(start, 'yyyy-MM-dd'),
    end: format(today, 'yyyy-MM-dd'),
  }
}

const toStart = (dateStr) => new Date(`${dateStr}T00:00:00Z`)
const toEndExclusive = (dateStr) => addDays(new Date(`${dateStr}T00:00:00Z`), 1)

const formatFractionToPercent = (value) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return `${(Number(value) * 100).toFixed(2)}%`
}

const formatPercentValue = (value, digits = 2) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return `${Number(value).toFixed(digits)}%`
}

const formatTime = (iso) => {
  if (!iso) return '—'
  const date = new Date(iso)
  return format(date, 'yyyy-MM-dd HH:mm:ss')
}

const formatDate = (iso) => {
  if (!iso) return '—'
  const date = new Date(iso)
  return format(date, 'yyyy-MM-dd')
}

const formatClock = (iso) => {
  if (!iso) return '—'
  const date = new Date(iso)
  return format(date, 'HH:mm:ss')
}

const strictAmountFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
})

const formatAmountStrict = (value) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return strictAmountFormatter.format(Number(value))
}

const normalizeDecimalString = (value) => {
  if (value === null || value === undefined) return null
  if (typeof value === 'string') {
    const trimmed = value.trim()
    if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
      return trimmed
    }
  }
  const num = Number(value)
  if (Number.isNaN(num)) return null
  const fixed = num.toFixed(18)
  return fixed.replace(/\.?0+$/, '')
}

const formatUnfilledTrunc = (value) => {
  const full =
    value === null || value === undefined ? '—' : typeof value === 'string' ? value : String(value)
  const normalized = normalizeDecimalString(value)
  if (!normalized) {
    return { display: '—', full }
  }
  const negative = normalized.startsWith('-')
  const unsigned = negative ? normalized.slice(1) : normalized
  const [whole, frac = ''] = unsigned.split('.')
  if (!frac.length) {
    return { display: negative ? `-${whole}` : whole, full }
  }
  const display = (() => {
    if (whole !== '0') {
      const trunc = frac.slice(0, 2)
      return trunc ? `${whole}.${trunc}` : whole
    }
    const firstNonZero = frac.search(/[1-9]/)
    if (firstNonZero === -1) {
      return '0'
    }
    const end = Math.min(firstNonZero + 2, frac.length)
    return `0.${frac.slice(0, end)}`
  })()
  return { display: negative ? `-${display}` : display, full }
}

const SortableHeader = ({ label, sortKey, onSort, sortIcon, tooltip }) => {
  const trigger = (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground transition hover:text-foreground"
    >
      <span>{label}</span>
      <span className="text-[10px] text-muted-foreground">{sortIcon(sortKey)}</span>
    </button>
  )

  if (!tooltip) {
    return trigger
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>{trigger}</TooltipTrigger>
      <TooltipContent className="max-w-xs text-left text-xs leading-relaxed">
        {tooltip}
      </TooltipContent>
    </Tooltip>
  )
}

const sortKeyMap = {
  pair: 'pair',
  order_id: 'order_id',
  created_at: 'time',
  venue: 'venue',
  exec_out: 'exec_out',
  unfilled: 'unfilled',
  miss_pct: 'miss_pct',
  solver_fee_pct: 'solver_fee_pct',
  latency_ms: 'latency_ms',
}

const buildSortParam = (sortConfig) => {
  if (!sortConfig?.key || !sortConfig?.direction) {
    return 'time_desc'
  }
  const field = sortKeyMap[sortConfig.key] || 'time'
  return `${field}_${sortConfig.direction}`
}

const parsePairTokens = (raw) => {
  if (!raw) return null
  const trimmed = String(raw).trim()
  if (trimmed.includes('->')) {
    const [base, quote] = trimmed.split('->').map((part) => part.trim())
    return base && quote ? { base, quote } : null
  }
  if (trimmed.includes('/')) {
    const [base, quote] = trimmed.split('/').map((part) => part.trim())
    return base && quote ? { base, quote } : null
  }
  if (trimmed.includes('-')) {
    const [base, quote] = trimmed.split('-').map((part) => part.trim())
    return base && quote ? { base, quote } : null
  }
  return null
}

const getCanonicalTokens = (order) => {
  const raw =
    order?.pair ||
    order?.pair_slug ||
    order?.pair_key ||
    (order?.asset_in && order?.asset_out ? `${order.asset_in}-${order.asset_out}` : null)
  const direct = parsePairTokens(raw)
  if (direct) return direct
  if (order?.asset_in && order?.asset_out) {
    return { base: String(order.asset_in), quote: String(order.asset_out) }
  }
  return null
}

const formatPairLabel = (order) => {
  const tokens = getCanonicalTokens(order)
  if (!tokens) return '—'
  return `${tokens.base} / ${tokens.quote}`
}

const formatPairDirectional = (order) => {
  const tokens = getCanonicalTokens(order)
  if (!tokens) return '—'
  const sideId = Number(order?.side_id)
  if (sideId === 2) {
    return `${tokens.quote} / ${tokens.base}`
  }
  return `${tokens.base} / ${tokens.quote}`
}

const sideLabel = (sideId) => {
  const value = Number(sideId)
  if (value === 1) return 'ASK'
  if (value === 2) return 'BID'
  return '—'
}

const formatPairSlug = (order) => {
  const tokens = getCanonicalTokens(order)
  if (tokens) return `${tokens.base}-${tokens.quote}`.replace(/\s+/g, '')
  const raw =
    order?.pair ||
    order?.pair_slug ||
    order?.pair_key ||
    (order?.asset_in && order?.asset_out ? `${order.asset_in}-${order.asset_out}` : null)
  if (!raw) return null
  return String(raw).replace('->', '-').replace('/', '-').replace(/\s+/g, '')
}

const parseNumber = (value) => {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isNaN(num) ? null : num
}

const getDetailLegs = (detail) => {
  const legs = detail?.details_v2?.route?.legs
  if (Array.isArray(legs)) return legs
  const fallback = detail?.details_v2?.legs
  return Array.isArray(fallback) ? fallback : []
}

const normalizePairKey = (raw) => {
  if (!raw) return null
  return String(raw)
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace('->', '-')
    .replace('/', '-')
}

const findQuoteRouteLegForHop = (detail, hop, hopIndex) => {
  const route =
    detail?.quote_log_data?.estimate_res?.route ||
    detail?.details_v2?.quote_log_data?.estimate_res?.route
  if (!Array.isArray(route) || !route.length) return null
  const hopPairKey = normalizePairKey(hop?.pair)
  const hopSide = Number(hop?.side_id)
  const matched = route.find((leg) => {
    if (!leg || typeof leg !== 'object') return false
    const legPairKey = normalizePairKey(leg?.pair_slug || leg?.pair)
    const legSide = Number(leg?.side_id)
    const pairMatch = hopPairKey && legPairKey && hopPairKey === legPairKey
    const sideMatch = hopSide && legSide && hopSide === legSide
    if (pairMatch && sideMatch) return true
    if (pairMatch && !legSide && hopSide) return true
    return false
  })
  if (matched) return matched
  if (Number.isInteger(hopIndex) && route[hopIndex]) return route[hopIndex]
  return null
}

const getRouteLegEstOut = (routeLeg) => {
  if (!routeLeg || typeof routeLeg !== 'object') return null
  const direct = parseNumber(
    routeLeg.dest_amount ?? routeLeg.out_amount ?? routeLeg.amount_out ?? routeLeg.source_amount
  )
  if (direct != null) return direct
  const sources = routeLeg.source || routeLeg.sources
  if (sources && typeof sources === 'object') {
    const entries = Array.isArray(sources) ? sources : Object.values(sources)
    for (const entry of entries) {
      const out = parseNumber(entry?.out_amount ?? entry?.out ?? entry?.dest_amount)
      if (out != null) return out
    }
  }
  return null
}

const getHopEstOut = (detail, hop, hopIndex) => {
  if (!detail || !hop) return null
  const hopId = hop?.order_id ?? hop?.id
  const legs = getDetailLegs(detail)
  if (legs.length) {
    const leg =
      legs.find((item) => Number(item?.hop_id ?? item?.order_id ?? item?.id) === Number(hopId)) ||
      (Number.isInteger(hopIndex) ? legs[hopIndex] : null)
    const estOut = parseNumber(leg?.est_out ?? leg?.estimated_out ?? leg?.estimate_out)
    if (estOut != null) return estOut
  }
  const quoteLeg = findQuoteRouteLegForHop(detail, hop, hopIndex)
  return getRouteLegEstOut(quoteLeg)
}

const getHopFilledRatio = (detail, hop, hopIndex) => {
  const legs = getDetailLegs(detail)
  const hopId = hop?.order_id ?? hop?.id
  const leg =
    legs.find((item) => Number(item?.hop_id ?? item?.order_id ?? item?.id) === Number(hopId)) ||
    (Number.isInteger(hopIndex) ? legs[hopIndex] : null)
  const spend = parseNumber(leg?.spend)
  const unfilled = parseNumber(leg?.unfilled ?? hop?.unfilled)
  if (spend != null && spend > 0 && unfilled != null) {
    const ratio = (spend - unfilled) / spend
    if (!Number.isNaN(ratio)) {
      return Math.min(1, Math.max(0, ratio))
    }
  }
  return null
}

const getHopMissPct = (detail, hop, estOut, hopIndex) => {
  const fact = parseNumber(hop?.exec_out)
  if (fact == null || estOut == null) return null
  const filledRatio = getHopFilledRatio(detail, hop, hopIndex)
  const adjustedEst = filledRatio != null ? estOut * filledRatio : estOut
  if (!Number.isFinite(adjustedEst) || adjustedEst <= 0) return null
  return (adjustedEst - fact) / adjustedEst
}

const getMatchTxLabel = (match) =>
  match?.tx_hash ||
  match?.tx ||
  match?.external_order_id ||
  match?.external_id ||
  match?.ext_id ||
  match?.trade_id ||
  match?.id ||
  null

export function Orders() {
  const defaults = useMemo(() => defaultRange(), [])
  const emptyFilters = useMemo(
    () => ({
      start: defaults.start,
      end: defaults.end,
      pair: '',
      venue: '',
      minMiss: '',
      maxLatency: '',
    }),
    [defaults.end, defaults.start]
  )
  const [filters, setFilters] = useState(() => ({
    ...emptyFilters,
  }))
  const [page, setPage] = useState(1)
  const [sortConfig, setSortConfig] = useState({ key: 'created_at', direction: 'desc' })
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(true) // Start true to prevent premature empty controls
  const [error, setError] = useState(null)
  const [pageInfo, setPageInfo] = useState({
    page: 1,
    pageSize: PAGE_SIZE,
    totalPages: null,
    totalItems: null,
    hasNext: false,
  })
  const [expandedRows, setExpandedRows] = useState({})
  const [hopsCache, setHopsCache] = useState({})
  const [expandedHopRows, setExpandedHopRows] = useState({})
  const [matchesCache, setMatchesCache] = useState({})
  const firstEmptyAutoResetRef = useRef(false)

  useEffect(() => {
    setExpandedRows({})
    setExpandedHopRows({})
    setMatchesCache({})
  }, [orders])

  useEffect(() => {
    // Browser autofill can silently inject stale filters and hide all rows in demo mode.
    setFilters((prev) => ({
      ...prev,
      pair: '',
      venue: '',
      minMiss: '',
      maxLatency: '',
    }))
    setPage(1)
  }, [])


  const updateFilter = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }))
    setPage(1)
  }

  const handleResetFilters = () => {
    setFilters(emptyFilters)
    setSortConfig({ key: 'created_at', direction: 'desc' })
    setPage(1)
  }

  // Auto-reset logic: if the VERY FIRST load returns empty (likely due to browser autofill or stale persisted filters),
  // we try to auto-reset once to show the user some data.
  // We check `pageInfo.totalItems !== null` to ensure we actually got a response.
  useEffect(() => {
    const hasLoaded = !loading && !error && pageInfo.totalItems !== null
    const isEmpty = hasLoaded && orders.length === 0 && pageInfo.totalItems === 0

    if (!isEmpty) return
    if (firstEmptyAutoResetRef.current) return

    console.log('[Orders] Auto-resetting filters due to empty initial state')
    firstEmptyAutoResetRef.current = true
    handleResetFilters()
  }, [loading, error, orders.length, pageInfo.totalItems])

  useEffect(() => {
    if (!filters.start || !filters.end) {
      return
    }
    const params = new URLSearchParams({
      start: toStart(filters.start).toISOString(),
      end: toEndExclusive(filters.end).toISOString(),
      page: String(page),
      page_size: String(PAGE_SIZE),
      sort: buildSortParam(sortConfig),
    })
    if (filters.pair) params.set('pair', filters.pair)
    if (filters.venue) params.set('venue', filters.venue)
    if (filters.minMiss) params.set('min_miss', filters.minMiss)
    if (filters.maxLatency) params.set('max_latency', filters.maxLatency)

    const fetchOrders = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetchLive(`${API_BASE}/api/v4/orders?${params.toString()}`)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const payload = await res.json()
        const rows = payload?.orders || []
        const pagination = payload?.pagination || {}
        const totalPages = Number.isFinite(Number(pagination.total_pages))
          ? Number(pagination.total_pages)
          : null
        const totalItems = Number.isFinite(Number(pagination.total_items))
          ? Number(pagination.total_items)
          : null
        const hasNext =
          pagination.has_next ??
          (totalPages ? page < totalPages : Array.isArray(rows) && rows.length === PAGE_SIZE)
        setOrders(rows)
        setPageInfo({
          page,
          pageSize: PAGE_SIZE,
          totalPages,
          totalItems,
          hasNext: Boolean(hasNext),
        })
        if (totalPages && page > totalPages) {
          setPage(totalPages)
        }
      } catch (err) {
        setError(err?.message || 'Failed to load orders')
      } finally {
        setLoading(false)
      }
    }
    fetchOrders()
  }, [
    filters.start,
    filters.end,
    filters.pair,
    filters.venue,
    filters.minMiss,
    filters.maxLatency,
    page,
    sortConfig.key,
    sortConfig.direction,
  ])

  const handleSort = (key) => {
    setSortConfig((prev) => {
      if (prev.key !== key) return { key, direction: 'asc' }
      if (prev.direction === 'asc') return { key, direction: 'desc' }
      if (prev.direction === 'desc') return { key: null, direction: null }
      return { key, direction: 'asc' }
    })
    setPage(1)
  }

  const sortIcon = (key) => {
    if (sortConfig.key !== key || !sortConfig.direction) return ''
    return sortConfig.direction === 'asc' ? '↑' : '↓'
  }

  const fetchHops = async (rootId) => {
    if (!rootId) return
    setHopsCache((prev) => ({
      ...prev,
      [rootId]: { status: 'loading', data: [], error: null },
    }))
    try {
      const res = await fetchLive(`${API_BASE}/api/v4/orders/${rootId}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const payload = await res.json()
      const tree = payload?.tree
      const hops = Array.isArray(tree?.hops) ? tree.hops : []
      setHopsCache((prev) => ({
        ...prev,
        [rootId]: { status: 'success', data: hops, error: null, detail: payload },
      }))
      const hopMatches = Array.isArray(tree?.hop_matches) ? tree.hop_matches : []
      if (hopMatches.length) {
        setMatchesCache((prev) => {
          const next = { ...prev }
          hopMatches.forEach((entry) => {
            const hopId = entry?.order_id
            if (!hopId) return
            next[hopId] = {
              status: 'success',
              data: Array.isArray(entry?.matches) ? entry.matches : [],
              error: null,
            }
          })
          return next
        })
      }
    } catch (err) {
      try {
        const res = await fetchLive(`${API_BASE}/api/v4/orders/${rootId}/hops`)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const payload = await res.json()
        setHopsCache((prev) => ({
          ...prev,
          [rootId]: {
            status: 'success',
            data: payload?.orders || payload || [],
            error: null,
            detail: null,
          },
        }))
      } catch (fallbackErr) {
        setHopsCache((prev) => ({
          ...prev,
          [rootId]: {
            status: 'error',
            data: [],
            error: fallbackErr?.message || 'Failed to load hops',
            detail: null,
          },
        }))
      }
    }
  }

  const handleToggleRow = (rootId) => {
    if (!rootId) return
    setExpandedRows((prev) => {
      const willExpand = !prev[rootId]
      if (willExpand && !hopsCache[rootId]) {
        fetchHops(rootId)
      }
      return { ...prev, [rootId]: willExpand }
    })
  }

  const fetchMatches = async (hopId) => {
    if (!hopId) return
    setMatchesCache((prev) => ({
      ...prev,
      [hopId]: { status: 'loading', data: [], error: null },
    }))
    try {
      const res = await fetchLive(`${API_BASE}/api/v4/orders/${hopId}/matches`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const payload = await res.json()
      const data = Array.isArray(payload?.matches) ? payload.matches : payload?.matches || []
      setMatchesCache((prev) => ({
        ...prev,
        [hopId]: { status: 'success', data, error: null },
      }))
    } catch (err) {
      setMatchesCache((prev) => ({
        ...prev,
        [hopId]: {
          status: 'error',
          data: [],
          error: err?.message || 'Failed to load matches',
        },
      }))
    }
  }

  const handleToggleHop = (hopId) => {
    if (!hopId) return
    setExpandedHopRows((prev) => {
      const willExpand = !prev[hopId]
      if (willExpand && !matchesCache[hopId]) {
        fetchMatches(hopId)
      }
      return { ...prev, [hopId]: willExpand }
    })
  }

  const renderExecution = (order, missBad, estOverride = null) => (
    <div className="flex flex-wrap items-center gap-1 font-mono">
      <span className="text-muted-foreground">Est:</span>
      <span className="text-foreground">
        {formatAmountStrict(estOverride ?? order.raw_est)}
      </span>
      <span className="text-muted-foreground">/</span>
      <span className={cn('text-foreground', missBad && 'text-destructive font-semibold')}>
        Fact: {formatAmountStrict(order.exec_out)}
      </span>
    </div>
  )

  const renderFee = (order) => {
    const pctRaw = order.solver_fee_pct == null ? '—' : String(order.solver_fee_pct)
    const pctFormatted = formatPercentValue(order.solver_fee_pct, 4)
    const outFull = order.solver_fee_out ?? '—'
    const grossFull = order.gross_est_out ?? '—'
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span>{formatPercentValue(order.solver_fee_pct)}</span>
        </TooltipTrigger>
        <TooltipContent className="text-xs space-y-1">
          <div>Fee % (formatted): {pctFormatted}</div>
          <div>Fee % (raw): {pctRaw}</div>
          <div>Fee Out: {outFull}</div>
          <div>Gross Est: {grossFull}</div>
        </TooltipContent>
      </Tooltip>
    )
  }

  const renderUnfilled = (order) => {
    const { display, full } = formatUnfilledTrunc(order.unfilled)
    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <span>{display}</span>
        </TooltipTrigger>
        <TooltipContent className="text-xs">{full}</TooltipContent>
      </Tooltip>
    )
  }

  const usdFormatter = useMemo(
    () =>
      new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 2,
      }),
    []
  )

  const formatUsd = (value) => {
    if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
    return usdFormatter.format(Number(value))
  }

  const formatIdSnippet = (value) => {
    if (!value) return '—'
    const str = String(value)
    if (str.length <= 14) return str
    return `${str.slice(0, 6)}…${str.slice(-4)}`
  }

  return (
    <TooltipProvider delayDuration={120}>
      <div className="flex w-full flex-col gap-6">
        <Card className="border-border/60 bg-card/90">
          <CardHeader>
            <CardTitle className="text-2xl">Orders</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-6">
              <label className="space-y-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                <span>Start</span>
                <Input
                  type="date"
                  autoComplete="off"
                  value={filters.start}
                  onChange={(event) => updateFilter('start', event.target.value)}
                />
              </label>
              <label className="space-y-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                <span>End</span>
                <Input
                  type="date"
                  autoComplete="off"
                  value={filters.end}
                  onChange={(event) => updateFilter('end', event.target.value)}
                />
              </label>
              <label className="space-y-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                <span>Pair</span>
                <Input
                  placeholder="USDT-ETH"
                  autoComplete="off"
                  value={filters.pair}
                  onChange={(event) => updateFilter('pair', event.target.value)}
                />
              </label>
              <label className="space-y-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                <span>Venue</span>
                <Input
                  placeholder="Binance"
                  autoComplete="off"
                  value={filters.venue}
                  onChange={(event) => updateFilter('venue', event.target.value)}
                />
              </label>
              <label className="space-y-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                <span>Min Miss</span>
                <Input
                  placeholder="0.01"
                  autoComplete="off"
                  value={filters.minMiss}
                  onChange={(event) => updateFilter('minMiss', event.target.value)}
                />
              </label>
              <label className="space-y-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                <span>Max Latency</span>
                <Input
                  placeholder="15000"
                  autoComplete="off"
                  value={filters.maxLatency}
                  onChange={(event) => updateFilter('maxLatency', event.target.value)}
                />
              </label>
            </div>
            <div className="mt-4 flex items-center justify-end">
              <Button type="button" variant="secondary" size="sm" onClick={handleResetFilters}>
                Reset Filters
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/90">
          <CardHeader className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <CardTitle className="text-lg">Solver Orders</CardTitle>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {pageInfo.totalItems != null && (
                <span>{pageInfo.totalItems.toLocaleString()} orders</span>
              )}
              <span>Page {pageInfo.page}</span>
            </div>
          </CardHeader>
          <CardContent>
            {loading && (
              <div className="rounded-md border border-border/60 bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
                Loading...
              </div>
            )}
            {error && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {error}
              </div>
            )}
            {!loading && !error && (
              <div className="overflow-x-auto">
                <Table className="table-auto">
                  <TableHeader>
                    <TableRow className="border-border/60">
                      <TableHead className="whitespace-nowrap">
                        <SortableHeader
                          label="Pair"
                          sortKey="pair"
                          onSort={handleSort}
                          sortIcon={sortIcon}
                        />
                      </TableHead>
                      <TableHead>
                        <SortableHeader
                          label="ID"
                          sortKey="order_id"
                          onSort={handleSort}
                          sortIcon={sortIcon}
                        />
                      </TableHead>
                      <TableHead className="whitespace-nowrap">
                        <SortableHeader
                          label="Date"
                          sortKey="created_at"
                          onSort={handleSort}
                          sortIcon={sortIcon}
                        />
                      </TableHead>
                      <TableHead className="whitespace-nowrap">Time</TableHead>
                      <TableHead>
                        <SortableHeader
                          label="Venue"
                          sortKey="venue"
                          onSort={handleSort}
                          sortIcon={sortIcon}
                        />
                      </TableHead>
                      <TableHead>Route</TableHead>
                      <TableHead>Side</TableHead>
                      <TableHead>
                        <SortableHeader
                          label="Execution (Fact)"
                          sortKey="exec_out"
                          onSort={handleSort}
                          sortIcon={sortIcon}
                        />
                      </TableHead>
                      <TableHead>
                        <SortableHeader
                          label="Unfilled"
                          sortKey="unfilled"
                          onSort={handleSort}
                          sortIcon={sortIcon}
                        />
                      </TableHead>
                      <TableHead>
                        <SortableHeader
                          label="Miss %"
                          sortKey="miss_pct"
                          onSort={handleSort}
                          sortIcon={sortIcon}
                        />
                      </TableHead>
                      <TableHead>
                        <SortableHeader
                          label="Fee (%)"
                          sortKey="solver_fee_pct"
                          onSort={handleSort}
                          sortIcon={sortIcon}
                        />
                      </TableHead>
                      <TableHead>
                        <SortableHeader
                          label="Latency"
                          sortKey="latency_ms"
                          onSort={handleSort}
                          sortIcon={sortIcon}
                        />
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {orders.map((order) => {
                      const miss = Number(order.miss_pct)
                      const latency = Number(order.latency_ms)
                      const missBad = !Number.isNaN(miss) && Math.abs(miss) > 0.01
                      const latencyBad = !Number.isNaN(latency) && latency > 15000
                      const isOutlier = missBad || latencyBad
                      const rootId = order.root_id ?? order.group_order_id ?? order.order_id
                      const isExpanded = Boolean(expandedRows[rootId])
                      const hopsEntry = rootId ? hopsCache[rootId] : null
                      const hopsLoading = hopsEntry?.status === 'loading'
                      const hopsError = hopsEntry?.status === 'error' ? hopsEntry.error : null
                      const hops =
                        hopsEntry?.status === 'success' && Array.isArray(hopsEntry.data)
                          ? hopsEntry.data
                          : []
                      const sortedHops = [...hops].sort((a, b) => {
                        const aTime = a?.created_at ? new Date(a.created_at).getTime() : 0
                        const bTime = b?.created_at ? new Date(b.created_at).getTime() : 0
                        return aTime - bTime
                      })
                      const pairLabel = formatPairDirectional(order)
                      const pairSlug = formatPairSlug(order)
                      return (
                        <Fragment key={order.order_id}>
                          <TableRow
                            className={cn('border-border/60', isOutlier && 'bg-amber-500/10')}
                          >
                            <TableCell className="text-sm text-foreground whitespace-nowrap">
                              <div className="flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleToggleRow(rootId)}
                                  disabled={!rootId}
                                  aria-expanded={isExpanded}
                                  aria-label="Toggle order hops"
                                  className={cn(
                                    'inline-flex h-6 w-6 items-center justify-center rounded-md border border-border/60 text-muted-foreground transition hover:text-foreground hover:border-border/80 disabled:cursor-not-allowed disabled:opacity-40'
                                  )}
                                >
                                  {isExpanded ? (
                                    <ChevronDown className="h-4 w-4" />
                                  ) : (
                                    <ChevronRight className="h-4 w-4" />
                                  )}
                                </button>
                                {pairSlug ? (
                                  <Link
                                    to={`/pair/${pairSlug}`}
                                    className="text-sm font-semibold text-foreground transition hover:text-primary"
                                  >
                                    {pairLabel}
                                  </Link>
                                ) : (
                                  <span className="text-sm font-semibold text-foreground">
                                    {pairLabel}
                                  </span>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="font-mono text-xs text-muted-foreground">
                              <div className="flex items-center gap-2">
                                {isOutlier && (
                                  <AlertTriangle className="h-3 w-3 text-amber-300" />
                                )}
                                <Link
                                  to={`/order/${order.order_id}`}
                                  className="underline-offset-2 hover:text-foreground hover:underline"
                                >
                                  {order.order_id}
                                </Link>
                                <button
                                  type="button"
                                  className="inline-flex h-5 w-5 items-center justify-center rounded border border-border/60 bg-muted/30 text-muted-foreground transition hover:bg-muted/60 hover:text-foreground"
                                  onClick={(event) => {
                                    event.preventDefault()
                                    event.stopPropagation()
                                    navigator.clipboard.writeText(String(order.order_id))
                                  }}
                                  aria-label="Copy order id"
                                >
                                  <Copy className="h-3 w-3" />
                                </button>
                              </div>
                            </TableCell>
                            <TableCell className="text-sm text-foreground whitespace-nowrap">
                              {formatDate(order.created_at)}
                            </TableCell>
                            <TableCell className="text-sm text-foreground whitespace-nowrap">
                              {formatClock(order.created_at)}
                            </TableCell>
                            <TableCell className="text-sm text-muted-foreground">
                              {order.venue ?? order.venue_id ?? 'Unknown'}
                            </TableCell>
                            <TableCell className="text-sm text-foreground">
                              {order.route ?? '—'}
                            </TableCell>
                            <TableCell className="text-sm text-foreground">
                              {order.side || sideLabel(order.side_id)}
                            </TableCell>
                            <TableCell className="text-sm">
                              {renderExecution(order, missBad)}
                            </TableCell>
                            <TableCell className="text-sm text-foreground font-mono">
                              {renderUnfilled(order)}
                            </TableCell>
                            <TableCell
                              className={cn(
                                'text-sm',
                                missBad ? 'text-destructive font-semibold' : 'text-foreground'
                              )}
                            >
                              {formatFractionToPercent(order.miss_pct)}
                            </TableCell>
                            <TableCell
                              className={cn(
                                'text-sm',
                                order.solver_fee_pct != null
                                  ? 'text-foreground'
                                  : 'text-muted-foreground'
                              )}
                            >
                              {renderFee(order)}
                            </TableCell>
                            <TableCell
                              className={cn(
                                'text-sm',
                                latencyBad ? 'text-amber-300 font-semibold' : 'text-foreground'
                              )}
                            >
                              {order.latency_ms ? `${Math.round(order.latency_ms)} ms` : '—'}
                            </TableCell>
                          </TableRow>
                          {isExpanded && (
                            <TableRow className="border-border/60 bg-muted/10">
                              <TableCell colSpan={12} className="p-4">
                                {hopsLoading && (
                                  <div className="text-sm text-muted-foreground">
                                    Loading hops...
                                  </div>
                                )}
                                {hopsError && (
                                  <div className="text-sm text-destructive">{hopsError}</div>
                                )}
                                {!hopsLoading && !hopsError && sortedHops.length === 0 && (
                                  <div className="text-sm text-muted-foreground">
                                    No hops found for this order.
                                  </div>
                                )}
                                {!hopsLoading && !hopsError && sortedHops.length > 0 && (
                                  <Table className="table-auto">
                                    <TableHeader>
                                      <TableRow className="border-border/60">
                                        <TableHead className="text-xs">ID</TableHead>
                                        <TableHead className="text-xs whitespace-nowrap">
                                          Pair
                                        </TableHead>
                                        <TableHead className="text-xs">Side</TableHead>
                                        <TableHead className="text-xs whitespace-nowrap">
                                          Time
                                        </TableHead>
                                        <TableHead className="text-xs">Venue</TableHead>
                                        <TableHead className="text-xs">Execution</TableHead>
                                        <TableHead className="text-xs">Unfilled</TableHead>
                                        <TableHead className="text-xs">Miss %</TableHead>
                                        <TableHead className="text-xs">Fee ($)</TableHead>
                                        <TableHead className="text-xs">Latency</TableHead>
                                      </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                      {sortedHops.map((hop, hopIndex) => {
                                        const detail = hopsEntry?.detail
                                        const hopEstOut = getHopEstOut(detail, hop, hopIndex)
                                        const hopMissDerived = getHopMissPct(
                                          detail,
                                          hop,
                                          hopEstOut,
                                          hopIndex
                                        )
                                        const hopMissValue = hop.miss_pct ?? hopMissDerived
                                        const hopMiss = parseNumber(hopMissValue)
                                        const hopLatency = Number(hop.latency_ms)
                                        const hopMissBad =
                                          hopMiss != null && Math.abs(hopMiss) > 0.01
                                        const hopLatencyBad =
                                          !Number.isNaN(hopLatency) && hopLatency > 15000
                                        const hopId = hop.order_id
                                        const hopExpanded = Boolean(expandedHopRows[hopId])
                                        const matchEntry = hopId ? matchesCache[hopId] : null
                                        const matchesLoading = matchEntry?.status === 'loading'
                                        const matchesError =
                                          matchEntry?.status === 'error' ? matchEntry.error : null
                                        const matches =
                                          matchEntry?.status === 'success' &&
                                            Array.isArray(matchEntry.data)
                                            ? matchEntry.data
                                            : []
                                        return (
                                          <Fragment key={hop.order_id}>
                                            <TableRow className="border-border/60">
                                              <TableCell className="text-xs text-muted-foreground">
                                                <div className="flex items-center gap-2">
                                                  <button
                                                    type="button"
                                                    onClick={() => handleToggleHop(hopId)}
                                                    disabled={!hopId}
                                                    aria-expanded={hopExpanded}
                                                    aria-label="Toggle hop matches"
                                                    className={cn(
                                                      'inline-flex h-5 w-5 items-center justify-center rounded-md border border-border/60 text-muted-foreground transition hover:text-foreground hover:border-border/80 disabled:cursor-not-allowed disabled:opacity-40'
                                                    )}
                                                  >
                                                    {hopExpanded ? (
                                                      <ChevronDown className="h-3.5 w-3.5" />
                                                    ) : (
                                                      <ChevronRight className="h-3.5 w-3.5" />
                                                    )}
                                                  </button>
                                                  <Link
                                                    to={`/order/${hop.order_id}`}
                                                    className="underline-offset-2 hover:text-foreground hover:underline"
                                                  >
                                                    {hop.order_id}
                                                  </Link>
                                                </div>
                                              </TableCell>
                                              <TableCell className="text-xs text-foreground whitespace-nowrap">
                                                {formatPairDirectional(hop)}
                                              </TableCell>
                                              <TableCell className="text-xs text-muted-foreground">
                                                {sideLabel(hop.side_id)}
                                              </TableCell>
                                              <TableCell className="text-xs text-foreground whitespace-nowrap">
                                                {formatTime(hop.created_at)}
                                              </TableCell>
                                              <TableCell className="text-xs text-muted-foreground">
                                                {hop.venue ?? hop.venue_id ?? 'Unknown'}
                                              </TableCell>
                                              <TableCell className="text-xs">
                                                {renderExecution(hop, hopMissBad, hopEstOut)}
                                              </TableCell>
                                              <TableCell className="text-xs text-foreground font-mono">
                                                {renderUnfilled(hop)}
                                              </TableCell>
                                              <TableCell
                                                className={cn(
                                                  'text-xs',
                                                  hopMissBad
                                                    ? 'text-destructive font-semibold'
                                                    : 'text-foreground'
                                                )}
                                              >
                                                {formatFractionToPercent(hopMissValue)}
                                              </TableCell>
                                              <TableCell
                                                className={cn(
                                                  'text-xs',
                                                  hop.network_fee_usd != null
                                                    ? 'text-foreground font-mono'
                                                    : 'text-muted-foreground'
                                                )}
                                              >
                                                {formatUsd(hop.network_fee_usd)}
                                              </TableCell>
                                              <TableCell
                                                className={cn(
                                                  'text-xs',
                                                  hopLatencyBad
                                                    ? 'text-amber-300 font-semibold'
                                                    : 'text-foreground'
                                                )}
                                              >
                                                {hop.latency_ms
                                                  ? `${Math.round(hop.latency_ms)} ms`
                                                  : '—'}
                                              </TableCell>
                                            </TableRow>
                                            {hopExpanded && (
                                              <TableRow className="border-border/60 bg-muted/10">
                                                <TableCell colSpan={10} className="p-4">
                                                  {matchesLoading && (
                                                    <div className="text-sm text-muted-foreground">
                                                      Loading matches...
                                                    </div>
                                                  )}
                                                  {matchesError && (
                                                    <div className="text-sm text-destructive">
                                                      {matchesError}
                                                    </div>
                                                  )}
                                                  {!matchesLoading &&
                                                    !matchesError &&
                                                    matches.length === 0 && (
                                                      <div className="text-sm text-muted-foreground">
                                                        No matches recorded.
                                                      </div>
                                                    )}
                                                  {!matchesLoading &&
                                                    !matchesError &&
                                                    matches.length > 0 && (
                                                      <Table className="table-auto">
                                                        <TableHeader>
                                                          <TableRow className="border-border/60">
                                                            <TableHead className="text-xs">
                                                              Time
                                                            </TableHead>
                                                            <TableHead className="text-xs">
                                                              Venue
                                                            </TableHead>
                                                            <TableHead className="text-xs">
                                                              Price
                                                            </TableHead>
                                                            <TableHead className="text-xs">
                                                              Amount
                                                            </TableHead>
                                                            <TableHead className="text-xs">
                                                              Value ($)
                                                            </TableHead>
                                                            <TableHead className="text-xs">
                                                              Fee ($)
                                                            </TableHead>
                                                            <TableHead className="text-xs">
                                                              Tx / Ext
                                                            </TableHead>
                                                          </TableRow>
                                                        </TableHeader>
                                                        <TableBody>
                                                          {matches.map((match) => (
                                                            <TableRow
                                                              key={match.id ?? match.created_at}
                                                              className="border-border/60"
                                                            >
                                                              <TableCell className="text-xs text-foreground">
                                                                {formatTime(match.created_at)}
                                                              </TableCell>
                                                              <TableCell className="text-xs text-muted-foreground">
                                                                {match.venue ??
                                                                  match.venue_id ??
                                                                  'Unknown'}
                                                              </TableCell>
                                                              <TableCell className="text-xs text-foreground font-mono">
                                                                {formatAmountStrict(match.filled_price)}
                                                              </TableCell>
                                                              <TableCell className="text-xs text-foreground font-mono">
                                                                {formatAmountStrict(match.filled_amount)}
                                                              </TableCell>
                                                              <TableCell className="text-xs text-foreground font-mono">
                                                                {formatUsd(match.filled_value_usd)}
                                                              </TableCell>
                                                              <TableCell className="text-xs text-foreground font-mono">
                                                                {formatUsd(match.network_fee_usd)}
                                                              </TableCell>
                                                              <TableCell className="text-xs text-muted-foreground">
                                                                <Tooltip>
                                                                  <TooltipTrigger asChild>
                                                                    <span>
                                                                      {formatIdSnippet(
                                                                        getMatchTxLabel(match)
                                                                      )}
                                                                    </span>
                                                                  </TooltipTrigger>
                                                                  <TooltipContent className="text-xs">
                                                                    {getMatchTxLabel(match) || '—'}
                                                                  </TooltipContent>
                                                                </Tooltip>
                                                              </TableCell>
                                                            </TableRow>
                                                          ))}
                                                        </TableBody>
                                                      </Table>
                                                    )}
                                                </TableCell>
                                              </TableRow>
                                            )}
                                          </Fragment>
                                        )
                                      })}
                                    </TableBody>
                                  </Table>
                                )}
                              </TableCell>
                            </TableRow>
                          )}
                        </Fragment>
                      )
                    })}
                    {orders.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={12} className="text-sm text-muted-foreground">
                          <div className="flex items-center justify-between gap-3">
                            <span>No orders found for the selected range.</span>
                            <Button type="button" variant="secondary" size="sm" onClick={handleResetFilters}>
                              Reset Filters
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-muted-foreground">
                Page {pageInfo.page}
                {pageInfo.totalPages ? ` of ${pageInfo.totalPages}` : ''}
              </div>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setPage((prev) => Math.max(prev - 1, 1))}
                  disabled={loading || pageInfo.page <= 1}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setPage((prev) => prev + 1)}
                  disabled={loading || !pageInfo.hasNext}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </TooltipProvider>
  )
}

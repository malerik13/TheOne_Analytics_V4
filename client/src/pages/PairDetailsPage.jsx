import { addDays, format, subDays } from 'date-fns'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams, useParams } from 'react-router-dom'
import { AlertTriangle, ChevronLeft, ChevronRight, Copy, Home } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { fetchLive } from '@/lib/liveFetch'
import { formatMetric } from '@/metrics/metricsConfig'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8002'
const PAGE_SIZE = 50
const VENUE_LIMIT = 20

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

const isValidDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

const readDateParam = (params, key, fallback) => {
  const value = params.get(key)
  return isValidDate(value) ? value : fallback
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

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
})

const strictAmountFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
})

const formatCurrency = (value) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return currencyFormatter.format(value)
}

const formatAmount = (value, digits = 4) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(Number(value))
}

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

const KpiCard = ({ title, value, tooltip }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Card className="border-border/60 bg-card/90">
        <CardHeader className="pb-2">
          <CardTitle className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-semibold text-foreground">{value}</p>
        </CardContent>
      </Card>
    </TooltipTrigger>
    <TooltipContent className="max-w-xs text-left text-xs leading-relaxed">
      {tooltip}
    </TooltipContent>
  </Tooltip>
)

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

export function PairDetailsPage({ showNetProfit = false }) {
  const { slug } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [page, setPage] = useState(1)
  const [pageInfo, setPageInfo] = useState({
    page: 1,
    pageSize: PAGE_SIZE,
    totalPages: null,
    totalItems: null,
    hasNext: false,
  })
  const [venueRows, setVenueRows] = useState([])
  const [venueLoading, setVenueLoading] = useState(false)
  const [venueError, setVenueError] = useState(null)
  const [sortConfig, setSortConfig] = useState({ key: 'created_at', direction: 'desc' })

  const { assetIn, assetOut } = useMemo(() => {
    if (!slug) return { assetIn: '', assetOut: '' }
    const [a, b] = slug.split('-')
    return { assetIn: a, assetOut: b }
  }, [slug])

  const defaults = useMemo(() => defaultRange(), [])

  const periodA = useMemo(
    () => ({
      start: readDateParam(searchParams, 'a_start', defaults.start),
      end: readDateParam(searchParams, 'a_end', defaults.end),
    }),
    [searchParams, defaults]
  )

  const periodB = useMemo(
    () => ({
      start: readDateParam(searchParams, 'b_start', defaults.start),
      end: readDateParam(searchParams, 'b_end', defaults.end),
    }),
    [searchParams, defaults]
  )

  const compareMode = searchParams.get('compare') === '1'
  const viewMode =
    compareMode && searchParams.get('view') === 'baseline' ? 'baseline' : 'current'

  const activeRange =
    compareMode && viewMode === 'baseline' ? periodA : compareMode ? periodB : periodA

  useEffect(() => {
    setPage(1)
  }, [assetIn, assetOut, activeRange.start, activeRange.end])

  const showAnomaliesOnly = useMemo(
    () => searchParams.get('filter') === 'anomalies',
    [searchParams]
  )

  const handleViewChange = (value) => {
    const nextParams = new URLSearchParams(searchParams)
    if (compareMode) {
      nextParams.set('view', value)
      setSearchParams(nextParams, { replace: true })
    }
  }

  const backLink = useMemo(() => {
    return `/?${searchParams.toString()}`
  }, [searchParams])

  useEffect(() => {
    if (!assetIn || !assetOut) return
    const params = new URLSearchParams({
      pair_slug: `${assetIn}-${assetOut}`,
      start: toStart(activeRange.start).toISOString(),
      end: toEndExclusive(activeRange.end).toISOString(),
      page: String(page),
      page_size: String(PAGE_SIZE),
      sort: buildSortParam(sortConfig),
    })
    const fetchOrders = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetchLive(`${API_BASE}/api/v4/orders?${params.toString()}`)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const payload = await res.json()
        const rows = payload.orders || []
        const pagination = payload.pagination || {}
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
      } catch {
        setError('Failed to load orders')
      } finally {
        setLoading(false)
      }
    }
    fetchOrders()
  }, [
    assetIn,
    assetOut,
    activeRange.start,
    activeRange.end,
    page,
    sortConfig.key,
    sortConfig.direction,
  ])

  useEffect(() => {
    if (!assetIn || !assetOut) return
    const params = new URLSearchParams({
      period_start: toStart(activeRange.start).toISOString(),
      period_end: toEndExclusive(activeRange.end).toISOString(),
      limit: String(VENUE_LIMIT),
    })
    const fetchVenues = async () => {
      setVenueLoading(true)
      setVenueError(null)
      try {
        const res = await fetch(
          `${API_BASE}/api/v4/pairs/${assetIn}-${assetOut}/venues?${params.toString()}`
        )
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const payload = await res.json()
        setVenueRows(payload.venues || [])
      } catch {
        setVenueError('Failed to load venues')
      } finally {
        setVenueLoading(false)
      }
    }
    fetchVenues()
  }, [assetIn, assetOut, activeRange.start, activeRange.end])

  const filteredOrders = useMemo(() => {
    if (!showAnomaliesOnly) return orders
    return orders.filter((order) => {
      const miss = Number(order.miss_pct)
      const latency = Number(order.latency_ms)
      const missBad = !Number.isNaN(miss) && Math.abs(miss) > 0.01
      const latencyBad = !Number.isNaN(latency) && latency > 15000
      return missBad || latencyBad
    })
  }, [orders, showAnomaliesOnly])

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

  const sortedOrders = useMemo(() => filteredOrders, [filteredOrders])

  const summary = useMemo(() => {
    let execTotal = 0
    let execCount = 0
    let feeTotal = 0
    let feeCount = 0
    let missSum = 0
    let missCount = 0

    orders.forEach((order) => {
      const execOut = Number(order.exec_out)
      if (!Number.isNaN(execOut)) {
        execTotal += execOut
        execCount += 1
      }
      const fee = Number(order.fee ?? order.fee_usd)
      if (!Number.isNaN(fee)) {
        feeTotal += fee
        feeCount += 1
      }
      const miss = Number(order.miss_pct)
      if (!Number.isNaN(miss)) {
        missSum += miss
        missCount += 1
      }
    })

    return {
      totalExecOut: execCount ? execTotal : null,
      totalFee: feeCount ? feeTotal : null,
      avgSlippage: missCount ? missSum / missCount : null,
    }
  }, [orders])

  return (
    <TooltipProvider delayDuration={120}>
      <div className="w-full space-y-6">
        <Card className="border-border/60 bg-card/90">
          <CardHeader className="space-y-4">
            <div className="flex items-center justify-between">
              <Button variant="ghost" size="sm" asChild>
                <Link to={backLink} className="flex items-center gap-2">
                  <ChevronLeft className="h-4 w-4" />
                  Back
                </Link>
              </Button>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Link to={backLink} className="hover:text-foreground transition">
                <Home className="h-4 w-4" />
              </Link>
              <ChevronRight className="h-4 w-4" />
              <span className="text-foreground font-medium">
                {assetIn} / {assetOut}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {showAnomaliesOnly && (
                <Badge variant="outline" className="border-amber-400/50 text-amber-300">
                  Anomalies Only
                </Badge>
              )}
              {compareMode && (
                <Tabs value={viewMode} onValueChange={handleViewChange}>
                  <TabsList className="bg-background/40">
                    <TabsTrigger value="current">Current</TabsTrigger>
                    <TabsTrigger value="baseline">Baseline</TabsTrigger>
                  </TabsList>
                </Tabs>
              )}
            </div>
          </CardHeader>
        </Card>

        <div className="grid gap-4 md:grid-cols-3">
          <KpiCard
            title={`Volume (${assetOut || 'Out'})`}
            value={formatAmount(summary.totalExecOut, 4)}
            tooltip="Total Filled Value (USD)"
          />
          <KpiCard
            title="Avg Miss %"
            value={formatFractionToPercent(summary.avgSlippage)}
            tooltip="(Target - Fact) / Target"
          />
          <KpiCard
            title="Total Fee"
            value={formatCurrency(summary.totalFee)}
            tooltip="Network Fee paid to CEX/Chain"
          />
        </div>

        <Card className="border-border/60 bg-card/90">
          <CardHeader>
            <CardTitle className="text-lg">By Venue</CardTitle>
            <p className="text-xs text-muted-foreground">
              Venue breakdown uses match volume (USD). Miss is shown at order-level only (not allocated to venues). Top {VENUE_LIMIT} by volume.
            </p>
          </CardHeader>
          <CardContent>
            {venueLoading && (
              <div className="rounded-md border border-border/60 bg-muted/30 px-4 py-3 text-sm text-muted-foreground">
                Loading...
              </div>
            )}
            {venueError && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive">
                {venueError}
              </div>
            )}
            {!venueLoading && !venueError && (
              <Table>
                <TableHeader>
                  <TableRow className="border-border/60">
                    <TableHead>Venue</TableHead>
                    <TableHead>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                            Orders
                          </span>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs text-left text-xs leading-relaxed">
                          Unique solver orders (group_order_id) associated with this venue in the selected period.
                        </TooltipContent>
                      </Tooltip>
                    </TableHead>
                    <TableHead>Matches</TableHead>
                    <TableHead>Volume</TableHead>
                    <TableHead>Share</TableHead>
                    <TableHead>Miss W-Mean</TableHead>
                    <TableHead>Miss P90</TableHead>
                    <TableHead>P90 Latency</TableHead>
                    {showNetProfit && <TableHead>Net Profit</TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {venueRows.map((venue) => (
                    <TableRow key={venue.venue} className="border-border/60">
                      <TableCell className="text-sm text-foreground">
                        {venue.venue || 'UNKNOWN'}
                      </TableCell>
                      <TableCell className="text-sm text-foreground">
                        {formatAmount(venue.total_orders, 0)}
                      </TableCell>
                      <TableCell className="text-sm text-foreground">
                        {formatAmount(venue.match_count, 0)}
                      </TableCell>
                      <TableCell className="text-sm text-foreground">
                        {formatMetric('volume_usd', venue.volume_usd)}
                      </TableCell>
                      <TableCell className="text-sm text-foreground">
                        {formatFractionToPercent(venue.volume_share)}
                      </TableCell>
                      <TableCell className="text-sm text-foreground">
                        {formatMetric('miss_w_mean', venue.miss_w_mean)}
                      </TableCell>
                      <TableCell className="text-sm text-foreground">
                        {formatMetric('miss_p90', venue.miss_p90)}
                      </TableCell>
                      <TableCell className="text-sm text-foreground">
                        {formatMetric('p90_latency', venue.p90_latency)}
                      </TableCell>
                      {showNetProfit && (
                        <TableCell className="text-sm text-foreground">
                          {formatMetric('net_profit_usd', venue.net_profit_usd)}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                  {venueRows.length === 0 && (
                    <TableRow>
                      <TableCell
                        colSpan={showNetProfit ? 9 : 8}
                        className="text-sm text-muted-foreground"
                      >
                        No venue data for this period.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/90">
          <CardHeader>
            <CardTitle className="text-lg">Orders</CardTitle>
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
              <>
                <Table>
                  <TableHeader>
                    <TableRow className="border-border/60">
                      <TableHead>
                        <SortableHeader
                          label="ID"
                          sortKey="order_id"
                          onSort={handleSort}
                          sortIcon={sortIcon}
                        />
                      </TableHead>
                      <TableHead>
                        <SortableHeader
                          label="Time"
                          sortKey="created_at"
                          onSort={handleSort}
                          sortIcon={sortIcon}
                        />
                      </TableHead>
                      <TableHead>
                        <SortableHeader
                          label="Venue"
                          sortKey="venue"
                          onSort={handleSort}
                          sortIcon={sortIcon}
                        />
                      </TableHead>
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
                    {sortedOrders.map((order) => {
                      const miss = Number(order.miss_pct)
                      const latency = Number(order.latency_ms)
                      const missBad = !Number.isNaN(miss) && Math.abs(miss) > 0.01
                      const latencyBad = !Number.isNaN(latency) && latency > 15000
                      const isOutlier = missBad || latencyBad
                      return (
                        <TableRow
                          key={order.order_id}
                          className={cn(
                            'border-border/60',
                            isOutlier && 'bg-amber-500/10'
                          )}
                        >
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            <div className="flex items-center gap-2">
                              {isOutlier && (
                                <AlertTriangle
                                  className="h-3 w-3 text-amber-300"
                                  aria-label="Outlier"
                                />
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
                          <TableCell className="text-sm text-foreground">
                            {formatTime(order.created_at)}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {order.venue ?? order.venue_id ?? 'Unknown'}
                          </TableCell>
                          <TableCell className="text-sm">
                            <div className="flex flex-wrap items-center gap-1 font-mono">
                              <span className="text-muted-foreground">Est:</span>
                              <span className="text-foreground">
                                {formatAmountStrict(order.raw_est)}
                              </span>
                              <span className="text-muted-foreground">/</span>
                              <span
                                className={cn(
                                  'text-foreground',
                                  missBad && 'text-destructive font-semibold'
                                )}
                              >
                                Fact: {formatAmountStrict(order.exec_out)}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-foreground font-mono">
                            {(() => {
                              const { display, full } = formatUnfilledTrunc(order.unfilled)
                              return (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <span>{display}</span>
                                  </TooltipTrigger>
                                  <TooltipContent className="text-xs">{full}</TooltipContent>
                                </Tooltip>
                              )
                            })()}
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
                            {(() => {
                              const pctRaw =
                                order.solver_fee_pct == null ? '—' : String(order.solver_fee_pct)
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
                            })()}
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
                      )
                    })}
                    {sortedOrders.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={8} className="text-sm text-muted-foreground">
                          No orders found for this period.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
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
                    </Button>
                  </div>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </TooltipProvider>
  )
}

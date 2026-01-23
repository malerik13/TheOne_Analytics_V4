import { Fragment, useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { format } from 'date-fns'
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Home,
  TrendingDown,
  TrendingUp,
} from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { RouteVisualizer } from '@/components/RouteVisualizer'
import { cn } from '@/lib/utils'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8002'
const LOGS_BASE = import.meta.env.VITE_GRAFANA_LOKI_URL || ''

const formatDateTime = (iso) => {
  if (!iso) return '—'
  const date = new Date(iso)
  return format(date, 'yyyy-MM-dd HH:mm:ss')
}

const formatLatencyMs = (start, end) => {
  if (!start || !end) return '—'
  const startDate = new Date(start)
  const endDate = new Date(end)
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    return '—'
  }
  const delta = endDate.getTime() - startDate.getTime()
  if (!Number.isFinite(delta)) return '—'
  return `${Math.round(delta)} ms`
}

const formatNumber = (value, digits = 4) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: digits,
  }).format(Number(value))
}

const formatCurrency = (value) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(Number(value))
}

const formatFractionToPercent = (value) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return `${(Number(value) * 100).toFixed(2)}%`
}

const formatPercentValue = (value, digits = 2) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return `${Number(value).toFixed(digits)}%`
}

const normalizeOrderDetails = (data) => {
  const order = data?.order ?? {}
  const details = data?.details_v2 ?? null
  const intent = details?.intent ?? null
  const route = details?.route ?? {}
  const ordersData = Array.isArray(details?.orders_data) ? details.orders_data : []
  const quoteLogData = details?.quote_log_data ?? null
  const hops = Array.isArray(details?.hops)
    ? details.hops
    : Array.isArray(data?.tree?.hops)
      ? data.tree.hops
      : []

  const matches = []
  if (Array.isArray(details?.hops)) {
    details.hops.forEach((hop) => {
      const hopId = hop?.order_id
      if (!Array.isArray(hop?.matches)) return
      hop.matches.forEach((match) => {
        matches.push({ ...match, hop_id: hopId })
      })
    })
  } else if (Array.isArray(data?.tree?.hop_matches)) {
    data.tree.hop_matches.forEach((entry) => {
      const hopId = entry?.order_id
      if (!Array.isArray(entry?.matches)) return
      entry.matches.forEach((match) => {
        matches.push({ ...match, hop_id: hopId })
      })
    })
  } else if (Array.isArray(data?.matches)) {
    data.matches.forEach((match) => matches.push(match))
  }

  const matchTimeValue = (match) => {
    const raw = match?.created_at || match?.timestamp || match?.date
    if (!raw) return null
    const time = new Date(raw).getTime()
    return Number.isNaN(time) ? null : time
  }

  matches.sort((a, b) => {
    const aTime = matchTimeValue(a)
    const bTime = matchTimeValue(b)
    if (aTime == null && bTime == null) return 0
    if (aTime == null) return 1
    if (bTime == null) return -1
    return aTime - bTime
  })

  return {
    order,
    intent,
    route,
    hops,
    matches,
    ordersData,
    quoteLogData,
  }
}

const buildLogsUrl = (orderId, startIso, endIso) => {
  if (!LOGS_BASE || !orderId) return null
  const startMs = startIso ? new Date(startIso).getTime() : null
  const endMs = endIso ? new Date(endIso).getTime() : null
  const safeStart = Number.isFinite(startMs) ? startMs : null
  const safeEnd = Number.isFinite(endMs) ? endMs : null
  const windowMs = 15 * 60 * 1000
  const fallbackEnd = safeEnd ?? Date.now()
  const fallbackStart = safeStart ?? fallbackEnd - windowMs

  if (LOGS_BASE.includes('{orderId}')) {
    return LOGS_BASE.replace('{orderId}', String(orderId))
      .replace('{from}', String(fallbackStart))
      .replace('{to}', String(fallbackEnd))
  }

  try {
    const url = new URL(LOGS_BASE)
    url.searchParams.set('order_id', String(orderId))
    url.searchParams.set('from', String(fallbackStart))
    url.searchParams.set('to', String(fallbackEnd))
    return url.toString()
  } catch (err) {
    return LOGS_BASE
  }
}

const statusMeta = (status) => {
  switch (status) {
    case 6:
      return { label: 'Filled', tone: 'border-success/40 bg-success/15 text-success' }
    case 5:
      return { label: 'Partial', tone: 'border-amber-400/50 bg-amber-500/15 text-amber-300' }
    case 8:
      return { label: 'Failed', tone: 'border-destructive/40 bg-destructive/15 text-destructive' }
    default:
      return { label: 'Unknown', tone: 'border-border/60 bg-muted/30 text-muted-foreground' }
  }
}

export function OrderDetailsPage({ showNetProfit = false }) {
  const { orderId } = useParams()
  const [searchParams] = useSearchParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [expandedHops, setExpandedHops] = useState({})
  const [intentOpen, setIntentOpen] = useState(false)

  useEffect(() => {
    if (!orderId) return
    const fetchDetail = async () => {
      setLoading(true)
      setError(null)
      try {
        const res = await fetch(`${API_BASE}/api/v4/orders/${orderId}`)
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const payload = await res.json()
        setData(payload)
      } catch (err) {
        setError(err.message || 'Failed to load order detail')
      } finally {
        setLoading(false)
      }
    }
    fetchDetail()
  }, [orderId])

  const normalized = useMemo(() => normalizeOrderDetails(data), [data])
  const order = normalized.order
  const execFact = order.exec_fact ?? order.exec_out
  const execFactUsd = order.exec_fact_usd ?? order.exec_out_usd
  const intent = normalized.intent
  const hops = normalized.hops
  const matches = normalized.matches
  const route = normalized.route
  const ordersData = normalized.ordersData
  const quoteLogData = normalized.quoteLogData
  const pairSlug = order.pair || ''
  const [assetIn, assetOut] = pairSlug.includes('->')
    ? pairSlug.split('->')
    : pairSlug.includes('-')
      ? pairSlug.split('-')
      : ['', '']
  const status = statusMeta(order.status)
  const closedAt = order.closed_at || order.updated_at
  const latencyV0 = formatLatencyMs(order.created_at, closedAt)

  useEffect(() => {
    setExpandedHops({})
    setIntentOpen(false)
  }, [orderId, route, matches.length])

  const paramsString = useMemo(() => searchParams.toString(), [searchParams])

  const backLink = useMemo(() => {
    if (!pairSlug) return `/?${paramsString}`
    return `/pair/${pairSlug}${paramsString ? `?${paramsString}` : ''}`
  }, [pairSlug, paramsString])

  const homeLink = useMemo(() => {
    return `/?${paramsString}`
  }, [paramsString])

  const pairLink = useMemo(() => {
    if (!pairSlug) return null
    return `/pair/${pairSlug}${paramsString ? `?${paramsString}` : ''}`
  }, [pairSlug, paramsString])

  const netProfitNumber = showNetProfit ? Number(order.net_profit_usd) : Number.NaN
  const netProfitTone =
    !Number.isNaN(netProfitNumber) && netProfitNumber < 0
      ? 'text-rose-500'
      : !Number.isNaN(netProfitNumber) && netProfitNumber > 0
        ? 'text-emerald-400'
        : 'text-foreground'

  const slippageNumber = Number(order.miss_pct)
  const slippageTone =
    !Number.isNaN(slippageNumber) && slippageNumber > 0
      ? 'text-rose-500'
      : 'text-emerald-400'

  const routeLegs = useMemo(() => {
    if (Array.isArray(route?.legs) && route.legs.length > 0) return route.legs
    if (ordersData.length > 0) {
      return ordersData
        .filter((item) => item && typeof item === 'object')
        .map((item, index) => ({
          index,
          hop_id: item.ID,
          from: item.From,
          to: item.To,
          side: item.OrderSide,
        }))
        .filter((item) => item.from && item.to)
    }
    return []
  }, [route, ordersData])

  const routeString = useMemo(() => {
    if (route?.string) return route.string
    if (order.route) return order.route
    if (routeLegs.length > 0) {
      const start = routeLegs[0]?.from
      const tos = routeLegs.map((leg) => leg.to).filter(Boolean)
      if (start && tos.length) {
        return `${start}→${tos.join('→')}`
      }
    }
    if (pairSlug) {
      return pairSlug.replace('->', '→').replace('-', '→')
    }
    return '—'
  }, [route, order.route, routeLegs, pairSlug])

  const quoteLatency = useMemo(() => {
    const start = intent?.created_at || order.created_at
    const end = intent?.updated_at || order.updated_at
    if (!start || !end) return '—'
    const startMs = new Date(start).getTime()
    const endMs = new Date(end).getTime()
    if (Number.isNaN(startMs) || Number.isNaN(endMs)) return '—'
    return `${Math.max(endMs - startMs, 0)} ms`
  }, [intent, order.created_at, order.updated_at])

  const logsUrl = useMemo(
    () => buildLogsUrl(orderId, order.created_at, closedAt),
    [orderId, order.created_at, closedAt]
  )

  const quoteLogPreview = useMemo(() => {
    if (!quoteLogData) return null
    try {
      const raw = JSON.stringify(quoteLogData, null, 2)
      if (raw.length <= 2000) return raw
      return `${raw.slice(0, 2000)}…`
    } catch (err) {
      return null
    }
  }, [quoteLogData])

  const hopMatchesById = useMemo(() => {
    const map = new Map()
    matches.forEach((match) => {
      const hopId = match?.hop_id
      if (hopId == null) return
      const existing = map.get(hopId) || []
      existing.push(match)
      map.set(hopId, existing)
    })
    return map
  }, [matches])

  const matchTimeValue = (match) => {
    const raw = match?.created_at || match?.timestamp || match?.date
    if (!raw) return null
    const time = new Date(raw).getTime()
    return Number.isNaN(time) ? null : time
  }

  const flattenedMatches = useMemo(() => matches, [matches])

  const formatMatchTime = (match) => formatDateTime(match?.created_at || match?.timestamp || match?.date)

  const formatIdSnippet = (value) => {
    if (!value) return '—'
    const str = String(value)
    if (str.length <= 14) return str
    return `${str.slice(0, 6)}…${str.slice(-4)}`
  }

  const timelineEvents = useMemo(() => {
    const events = []
    if (order.created_at) {
      events.push({ time: order.created_at, label: 'Order created' })
    }
    if (intent?.created_at && intent.created_at !== order.created_at) {
      events.push({ time: intent.created_at, label: 'Intent logged' })
    }
    if (intent?.updated_at) {
      events.push({ time: intent.updated_at, label: 'Quote updated' })
    }
    hops.forEach((hop) => {
      if (hop?.created_at) {
        events.push({
          time: hop.created_at,
          label: `Hop ${hop.order_id ?? '—'} created`,
        })
      }
    })
    flattenedMatches.forEach((match, index) => {
      const time = match?.created_at || match?.timestamp || match?.date
      if (!time) return
      const venueLabel = match?.venue || 'Unknown'
      events.push({
        time,
        label: `Match #${index + 1} · ${venueLabel}`,
      })
    })
    if (closedAt) {
      events.push({ time: closedAt, label: 'Order closed' })
    }
    return events
      .map((event) => ({
        ...event,
        timeValue: new Date(event.time).getTime(),
      }))
      .filter((event) => Number.isFinite(event.timeValue))
      .sort((a, b) => a.timeValue - b.timeValue)
  }, [order.created_at, intent, hops, flattenedMatches, closedAt])

  const toggleHop = (hopId) => {
    if (hopId == null) return
    setExpandedHops((prev) => ({
      ...prev,
      [hopId]: !prev[hopId],
    }))
  }

  return (
    <TooltipProvider delayDuration={120}>
      <div className="flex w-full flex-col gap-6">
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
            <Link to={homeLink} className="hover:text-foreground transition">
              <Home className="h-4 w-4" />
            </Link>
            <ChevronRight className="h-4 w-4" />
            {pairLink ? (
              <Link to={pairLink} className="hover:text-foreground transition">
                {pairSlug || 'Pair'}
              </Link>
            ) : (
              <span>{pairSlug || 'Pair'}</span>
            )}
            <ChevronRight className="h-4 w-4" />
            <span className="text-foreground font-medium">Order #{order.id || orderId}</span>
          </div>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-2xl">Order #{order.id || orderId}</CardTitle>
              <p className="text-sm text-muted-foreground mt-2">
                {formatDateTime(order.created_at)} → {formatDateTime(closedAt)}
              </p>
            </div>
            <Badge variant="outline" className={cn('px-3 py-1 text-xs', status.tone)}>
              {status.label}
            </Badge>
          </div>
        </CardHeader>
      </Card>

      {loading && (
        <Card className="border-border/60 bg-card/90">
          <CardContent className="space-y-4 py-6">
            <Skeleton className="h-4 w-[200px]" />
            <Skeleton className="h-4 w-[260px]" />
            <Skeleton className="h-4 w-[220px]" />
          </CardContent>
        </Card>
      )}

      {error && (
        <Card className="border-destructive/40 bg-destructive/10">
          <CardContent className="py-4 text-sm text-destructive">{error}</CardContent>
        </Card>
      )}

      {!loading && !error && (
        <Tabs defaultValue="details" className="w-full">
          <TabsList className="bg-background/40">
            <TabsTrigger value="details">Details</TabsTrigger>
            <TabsTrigger value="logs">System Logs</TabsTrigger>
          </TabsList>
          <TabsContent value="details" className="mt-6">
            <div className="flex flex-col gap-6">
              <Card className="border-border/60 bg-card/90">
                <CardHeader className="flex flex-row items-center justify-between gap-4">
                  <div>
                    <CardTitle className="text-lg">Quote & Intent Metadata</CardTitle>
                    <p className="text-xs text-muted-foreground mt-2">
                      Route: {routeString} · Legs: {routeLegs.length || '—'} · Quote latency: {quoteLatency}
                    </p>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setIntentOpen((prev) => !prev)}
                    aria-expanded={intentOpen}
                    aria-label="Toggle intent metadata"
                  >
                    <ChevronDown
                      className={cn(
                        'h-4 w-4 transition-transform',
                        intentOpen && 'rotate-180'
                      )}
                    />
                  </Button>
                </CardHeader>
                {intentOpen && (
                  <CardContent className="space-y-6">
                    <div className="grid gap-6 md:grid-cols-2">
                      <div className="space-y-2 text-sm">
                        <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                          Intent
                        </div>
                        <div>Group ID: {intent?.group_order_id ?? order.id ?? '—'}</div>
                        <div>Pair: {intent?.pair ?? order.pair ?? '—'}</div>
                        <div>Asset In: {intent?.asset_in ?? assetIn ?? '—'}</div>
                        <div>Asset Out: {intent?.asset_out ?? assetOut ?? '—'}</div>
                        <div>Status: {intent?.status ?? order.status ?? '—'}</div>
                        <div>Created: {formatDateTime(intent?.created_at ?? order.created_at)}</div>
                        <div>Updated: {formatDateTime(intent?.updated_at ?? order.updated_at)}</div>
                      </div>
                      <div className="space-y-2 text-sm">
                        <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                          Route Legs
                        </div>
                        {routeLegs.length === 0 ? (
                          <div className="text-muted-foreground">No route legs recorded.</div>
                        ) : (
                          <ol className="space-y-1 text-xs text-muted-foreground">
                            {routeLegs.map((leg) => (
                              <li key={`${leg.hop_id ?? leg.index}-${leg.from}-${leg.to}`}>
                                {leg.from} → {leg.to}
                                {leg.side ? ` · ${leg.side}` : ''}
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    </div>
                    {quoteLogPreview && (
                      <div className="space-y-2">
                        <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                          Quote Log Preview
                        </div>
                        <pre className="max-h-60 overflow-auto rounded-md border border-border/60 bg-muted/20 p-3 text-xs text-muted-foreground">
                          {quoteLogPreview}
                        </pre>
                      </div>
                    )}
                  </CardContent>
                )}
              </Card>

              <Card className="border-border/60 bg-card/90">
                <CardHeader>
                  <CardTitle className="text-lg">Execution Summary</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-3 text-sm">
                  <div>
                    <p className="text-xs text-muted-foreground">Filled</p>
                    <p className="font-mono text-foreground">{formatNumber(execFact, 5)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Value (USD)</p>
                    <p className="font-mono text-foreground">{formatCurrency(execFactUsd)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Avg Price</p>
                    <p className="font-mono text-foreground">
                      {execFactUsd && execFact
                        ? formatNumber(execFactUsd / execFact, 6)
                        : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Network Fee</p>
                    <p className="font-mono text-foreground">{formatCurrency(order.network_fee_usd)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Status</p>
                    <p className="text-foreground">{status.label}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Latency (v0)</p>
                    <p className="text-foreground">{latencyV0}</p>
                  </div>
                </CardContent>
              </Card>

              <div className="grid gap-4 md:grid-cols-4">
                <Card className="border-border/60 bg-card/90">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
                      Promise
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-semibold text-foreground font-mono">
                      {formatNumber(order.user_net_promise, 5)}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">What we promised.</p>
                  </CardContent>
                </Card>

                <Card className="border-border/60 bg-card/90">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
                      Fact
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-2xl font-semibold text-foreground font-mono">
                      {formatNumber(execFact, 5)}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">What we got.</p>
                  </CardContent>
                </Card>

                <Card className="border-border/60 bg-card/90">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
                      Miss %
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className={cn('text-2xl font-semibold font-mono', slippageTone)}>
                      {formatFractionToPercent(order.miss_pct)}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">Market deviation.</p>
                  </CardContent>
                </Card>

                {showNetProfit && (
                  <Card className="border-border/60 bg-card/90">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
                        Net Profit
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="flex items-center gap-2">
                        {netProfitNumber < 0 ? (
                          <TrendingDown className="h-4 w-4 text-rose-500" />
                        ) : (
                          <TrendingUp className="h-4 w-4 text-emerald-400" />
                        )}
                        <p className={cn('text-2xl font-semibold font-mono', netProfitTone)}>
                          {formatCurrency(order.net_profit_usd)}
                        </p>
                      </div>
                      <p className="mt-2 text-xs text-muted-foreground">The truth.</p>
                    </CardContent>
                  </Card>
                )}

                <Card className="border-border/60 bg-card/90">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
                      Solver Fee
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <p className="text-2xl font-semibold text-foreground font-mono">
                          {formatPercentValue(order.solver_fee_pct)}
                        </p>
                      </TooltipTrigger>
                      <TooltipContent className="text-xs space-y-1">
                        <div>Fee % (formatted): {formatPercentValue(order.solver_fee_pct, 4)}</div>
                        <div>Fee % (raw): {order.solver_fee_pct ?? '—'}</div>
                        <div>Fee Out: {order.solver_fee_out ?? '—'}</div>
                        <div>Gross Est: {order.gross_est_out ?? '—'}</div>
                      </TooltipContent>
                    </Tooltip>
                    <p className="mt-2 text-xs text-muted-foreground">Solver fee in %.</p>
                  </CardContent>
                </Card>
              </div>

              <Card className="border-border/60 bg-card/90">
                <CardHeader>
                  <CardTitle className="text-lg">Visual Route</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="text-sm text-muted-foreground">
                    {routeString}
                  </div>
                  <RouteVisualizer assetIn={assetIn} assetOut={assetOut} matches={flattenedMatches} />
                </CardContent>
              </Card>

              {hops.length > 0 && (
                <Card className="border-border/60 bg-card/90">
                  <CardHeader>
                    <CardTitle className="text-lg">Execution Tree</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Table className="table-auto">
                      <TableHeader>
                        <TableRow className="border-border/60">
                          <TableHead>ID</TableHead>
                          <TableHead>Time</TableHead>
                          <TableHead>Venue</TableHead>
                          <TableHead>Execution (Fact)</TableHead>
                          <TableHead>Unfilled</TableHead>
                          <TableHead>Miss %</TableHead>
                          <TableHead>Fee (%)</TableHead>
                          <TableHead>Latency</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {hops.map((hop) => {
                          const hopId = hop?.order_id
                          const hopMatchesList = hopId != null ? hopMatchesById.get(hopId) || [] : []
                          const isExpanded = Boolean(expandedHops[hopId])
                          const hopMiss = Number(hop?.miss_pct)
                          const hopLatency = Number(hop?.latency_ms)
                          const hopMissBad = !Number.isNaN(hopMiss) && Math.abs(hopMiss) > 0.01
                          const hopLatencyBad = !Number.isNaN(hopLatency) && hopLatency > 15000
                          return (
                            <Fragment key={hopId ?? hop?.created_at}>
                              <TableRow className="border-border/60">
                                <TableCell className="text-sm text-foreground">
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => toggleHop(hopId)}
                                      disabled={hopId == null}
                                      aria-expanded={isExpanded}
                                      aria-label="Toggle hop matches"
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
                                    <Link
                                      to={`/order/${hopId}`}
                                      className="font-mono text-xs text-muted-foreground hover:text-foreground hover:underline"
                                    >
                                      {hopId ?? '—'}
                                    </Link>
                                  </div>
                                </TableCell>
                                <TableCell className="text-sm text-foreground">
                                  {formatDateTime(hop?.created_at)}
                                </TableCell>
                                <TableCell className="text-sm text-muted-foreground">
                                  {hop?.venue ?? hop?.venue_id ?? 'Unknown'}
                                </TableCell>
                                <TableCell className="text-sm">
                                  <div className="flex flex-wrap items-center gap-1 font-mono">
                                    <span className="text-muted-foreground">Est:</span>
                                    <span className="text-foreground">
                                      {formatNumber(hop?.raw_est, 5)}
                                    </span>
                                    <span className="text-muted-foreground">/</span>
                                    <span className="text-foreground">
                                      Fact: {formatNumber(hop?.exec_out, 5)}
                                    </span>
                                  </div>
                                </TableCell>
                                <TableCell className="text-sm text-foreground font-mono">
                                  {formatNumber(hop?.unfilled, 5)}
                                </TableCell>
                                <TableCell
                                  className={cn(
                                    'text-sm',
                                    hopMissBad ? 'text-destructive font-semibold' : 'text-foreground'
                                  )}
                                >
                                  {formatFractionToPercent(hop?.miss_pct)}
                                </TableCell>
                                <TableCell
                                  className={cn(
                                    'text-sm',
                                    hop?.solver_fee_pct != null
                                      ? 'text-foreground'
                                      : 'text-muted-foreground'
                                  )}
                                >
                                  {formatPercentValue(hop?.solver_fee_pct)}
                                </TableCell>
                                <TableCell
                                  className={cn(
                                    'text-sm',
                                    hopLatencyBad ? 'text-amber-300 font-semibold' : 'text-foreground'
                                  )}
                                >
                                  {hop?.latency_ms ? `${Math.round(hop.latency_ms)} ms` : '—'}
                                </TableCell>
                              </TableRow>
                              {isExpanded && (
                                <TableRow className="border-border/60 bg-muted/10">
                                  <TableCell colSpan={8} className="p-4">
                                    {hopMatchesList.length === 0 ? (
                                      <p className="text-sm text-muted-foreground">
                                        No matches recorded.
                                      </p>
                                    ) : (
                                      <Table className="table-auto">
                                        <TableHeader>
                                          <TableRow className="border-border/60">
                                            <TableHead className="text-xs">Time</TableHead>
                                            <TableHead className="text-xs">Venue</TableHead>
                                            <TableHead className="text-xs">Price</TableHead>
                                            <TableHead className="text-xs">Amount</TableHead>
                                            <TableHead className="text-xs">Value ($)</TableHead>
                                            <TableHead className="text-xs">Fee ($)</TableHead>
                                            <TableHead className="text-xs">Tx / Ext</TableHead>
                                          </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                          {hopMatchesList.map((match) => (
                                            <TableRow
                                              key={match?.id ?? match?.created_at}
                                              className="border-border/60"
                                            >
                                              <TableCell className="text-xs text-foreground">
                                                {formatMatchTime(match)}
                                              </TableCell>
                                              <TableCell className="text-xs text-muted-foreground">
                                                {match?.venue ?? match?.venue_id ?? 'Unknown'}
                                              </TableCell>
                                              <TableCell className="text-xs text-foreground font-mono">
                                                {formatNumber(
                                                  match?.filled_price ?? match?.price,
                                                  6
                                                )}
                                              </TableCell>
                                              <TableCell className="text-xs text-foreground font-mono">
                                                {formatNumber(
                                                  match?.filled_amount ?? match?.amount,
                                                  4
                                                )}
                                              </TableCell>
                                              <TableCell className="text-xs text-foreground font-mono">
                                                {formatCurrency(match?.filled_value_usd)}
                                              </TableCell>
                                              <TableCell className="text-xs text-foreground font-mono">
                                                {formatCurrency(match?.network_fee_usd)}
                                              </TableCell>
                                              <TableCell className="text-xs text-muted-foreground">
                                                <Tooltip>
                                                  <TooltipTrigger asChild>
                                                    <span>
                                                      {formatIdSnippet(
                                                        match?.tx_hash ||
                                                          match?.external_order_id
                                                      )}
                                                    </span>
                                                  </TooltipTrigger>
                                                  <TooltipContent className="text-xs">
                                                    {match?.tx_hash ||
                                                      match?.external_order_id ||
                                                      '—'}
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
                  </CardContent>
                </Card>
              )}

              <Card className="border-border/60 bg-card/90">
                <CardHeader>
                  <CardTitle className="text-lg">Matches Breakdown</CardTitle>
                </CardHeader>
                <CardContent>
                  <Table>
                    <TableHeader>
                      <TableRow className="border-border/60">
                        <TableHead>Time</TableHead>
                        <TableHead>Venue</TableHead>
                        <TableHead>Side</TableHead>
                        <TableHead>Price</TableHead>
                        <TableHead>Amount</TableHead>
                        <TableHead>Value ($)</TableHead>
                        <TableHead>Fee ($)</TableHead>
                        <TableHead>Liquidity Source</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {flattenedMatches.map((match, index) => (
                        <TableRow key={`${match.venue}-${index}`} className="border-border/60">
                          <TableCell className="text-xs text-muted-foreground">
                            {formatMatchTime(match)}
                          </TableCell>
                          <TableCell className="text-sm text-foreground">
                            {match.venue || match.venue_id || 'Unknown'}
                          </TableCell>
                          <TableCell className="text-sm text-foreground font-mono">
                            {match.side || order.side || '—'}
                          </TableCell>
                          <TableCell className="text-sm text-foreground font-mono">
                            {formatNumber(match.filled_price ?? match.price, 6)}
                          </TableCell>
                          <TableCell className="text-sm text-foreground font-mono">
                            {formatNumber(match.filled_amount ?? match.amount, 4)}
                          </TableCell>
                          <TableCell className="text-sm text-foreground font-mono">
                            {formatCurrency(match.filled_value_usd)}
                          </TableCell>
                          <TableCell className="text-sm text-foreground font-mono">
                            {formatCurrency(match.network_fee_usd ?? order.network_fee_usd)}
                          </TableCell>
                          <TableCell className="text-sm text-muted-foreground">
                            {match.venue_id ?? '—'}
                          </TableCell>
                        </TableRow>
                      ))}
                      {flattenedMatches.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={8} className="text-sm text-muted-foreground">
                            Direct / Internal execution (no matches).
                          </TableCell>
                        </TableRow>
                      )}
                    </TableBody>
                  </Table>
                </CardContent>
              </Card>

              <Card className="border-border/60 bg-card/90">
                <CardHeader>
                  <CardTitle className="text-lg">Timeline</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  {timelineEvents.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No timeline events recorded.</p>
                  ) : (
                    timelineEvents.map((event, index) => (
                      <div key={`${event.label}-${index}`} className="flex gap-3">
                        <div className="mt-1 h-2 w-2 rounded-full bg-primary/60" />
                        <div>
                          <p className="text-sm font-semibold text-foreground">{event.label}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatDateTime(event.time)}
                          </p>
                        </div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>
          <TabsContent value="logs" className="mt-6">
            <Card className="border-border/60 bg-card/90">
              <CardHeader>
                <CardTitle className="text-lg">System Logs</CardTitle>
              </CardHeader>
              <CardContent>
                {logsUrl ? (
                  <iframe
                    title="Order Logs"
                    src={logsUrl}
                    className="h-[540px] w-full rounded-md border border-border/60"
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Logs view is disabled. Set `VITE_GRAFANA_LOKI_URL` to enable.
                  </p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}
      </div>
    </TooltipProvider>
  )
}

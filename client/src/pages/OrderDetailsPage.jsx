import { useEffect, useMemo, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { format } from 'date-fns'
import { ArrowRight, ChevronLeft, ChevronRight, Home, TrendingDown, TrendingUp } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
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

  const order = data?.order || {}
  const matches = data?.matches || []
  const pairSlug = order.pair || ''
  const [assetIn, assetOut] = pairSlug.includes('-') ? pairSlug.split('-') : ['', '']
  const status = statusMeta(order.status)
  const closedAt = order.closed_at || order.updated_at
  const latencyV0 = formatLatencyMs(order.created_at, closedAt)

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

  return (
    <TooltipProvider delayDuration={120}>
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-6">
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
        <>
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
                  {formatNumber(order.exec_fact, 5)}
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

          <RouteVisualizer assetIn={assetIn} assetOut={assetOut} matches={matches} />

          <Card className="border-border/60 bg-card/90">
            <CardHeader>
              <CardTitle className="text-lg">Execution Timeline</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-semibold text-foreground">Created At</p>
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(order.created_at)}
                </p>
              </div>
              <Separator />
              {matches.length > 0 ? (
                matches.map((match, index) => (
                  <div key={`${match.venue}-${index}`} className="space-y-1">
                    <p className="text-sm font-semibold text-foreground">
                      Match #{index + 1} · {match.venue || 'Unknown'}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatDateTime(match.timestamp || match.date)}
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No matches recorded.</p>
              )}
              <Separator />
              <div>
                <p className="text-sm font-semibold text-foreground">Closed At</p>
                <p className="text-xs text-muted-foreground">
                  {formatDateTime(closedAt)}
                </p>
              </div>
              <Separator />
              <div>
                <p className="text-sm font-semibold text-foreground">
                  Latency (v0: created→closed)
                </p>
                <p className="text-xs text-muted-foreground">{latencyV0}</p>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/90">
            <CardHeader>
              <CardTitle className="text-lg">Matches</CardTitle>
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
                    <TableHead>Fee ($)</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {matches.map((match, index) => (
                    <TableRow key={`${match.venue}-${index}`} className="border-border/60">
                      <TableCell className="text-xs text-muted-foreground">
                        {formatDateTime(match.timestamp || match.date)}
                      </TableCell>
                      <TableCell className="text-sm text-foreground">
                        {match.venue || 'Unknown'}
                      </TableCell>
                      <TableCell className="text-sm text-foreground font-mono">
                        {order.side || '—'}
                      </TableCell>
                      <TableCell className="text-sm text-foreground font-mono">
                        {formatNumber(match.price, 6)}
                      </TableCell>
                      <TableCell className="text-sm text-foreground font-mono">
                        {formatNumber(match.amount, 4)}
                      </TableCell>
                      <TableCell className="text-sm text-foreground font-mono">
                        {formatCurrency(order.network_fee_usd)}
                      </TableCell>
                    </TableRow>
                  ))}
                  {matches.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-sm text-muted-foreground">
                        Direct / Internal execution (no matches).
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </>
      )}
      </div>
    </TooltipProvider>
  )
}

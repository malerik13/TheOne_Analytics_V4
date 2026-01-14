import { addDays, format, subDays } from 'date-fns'
import { useEffect, useMemo, useState } from 'react'
import { Link, useSearchParams, useParams } from 'react-router-dom'
import { AlertTriangle, ChevronLeft, ChevronRight, Home } from 'lucide-react'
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
import { cn } from '@/lib/utils'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8002'

const defaultRange = () => {
  const today = new Date()
  const start = subDays(today, 3)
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

const formatPercent = (value) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return `${(Number(value) * 100).toFixed(2)}%`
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
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return currencyFormatter.format(value)
}

const formatAmount = (value, digits = 4) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—'
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(Number(value))
}

export function PairDetailsPage() {
  const { slug } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const [orders, setOrders] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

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
      const fee = Number(order.fee_usd)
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
    <div className="mx-auto w-full max-w-6xl space-y-6">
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
        <Card className="border-border/60 bg-card/90">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
              Volume ({assetOut || 'Out'})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-foreground">
              {formatAmount(summary.totalExecOut, 4)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/60 bg-card/90">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
              Avg Slippage
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-foreground">
              {formatPercent(summary.avgSlippage)}
            </p>
          </CardContent>
        </Card>
        <Card className="border-border/60 bg-card/90">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
              Total Fee
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-foreground">
              {formatCurrency(summary.totalFee)}
            </p>
          </CardContent>
        </Card>
      </div>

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
            <Table>
              <TableHeader>
                <TableRow className="border-border/60">
                  <TableHead>ID</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead>Venue</TableHead>
                  <TableHead>Execution</TableHead>
                  <TableHead>Miss %</TableHead>
                  <TableHead>Fee ($)</TableHead>
                  <TableHead>Latency</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredOrders.map((order) => {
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
                        </div>
                      </TableCell>
                      <TableCell className="text-sm text-foreground">
                        {formatTime(order.created_at)}
                      </TableCell>
                      <TableCell className="text-sm text-muted-foreground">
                        {order.venue_id ?? 'Unknown'}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col items-start gap-1 text-sm">
                          <span className="text-xs uppercase tracking-wide text-muted-foreground">
                            Est
                          </span>
                          <span className="text-foreground">
                            {formatAmount(order.raw_est, 5)}
                          </span>
                          <span className="text-xs uppercase tracking-wide text-muted-foreground">
                            Fact
                          </span>
                          <span
                            className={cn(
                              'text-foreground',
                              missBad && 'text-destructive font-semibold'
                            )}
                          >
                            {formatAmount(order.exec_out, 5)}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell
                        className={cn(
                          'text-sm',
                          missBad ? 'text-destructive font-semibold' : 'text-foreground'
                        )}
                      >
                        {formatPercent(order.miss_pct)}
                      </TableCell>
                      <TableCell
                        className={cn(
                          'text-sm',
                          order.fee_usd != null ? 'text-foreground' : 'text-muted-foreground'
                        )}
                      >
                        {formatCurrency(order.fee_usd)}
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
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

import { useCallback, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { addDays, format, subDays } from 'date-fns'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FacetFilter } from '@/components/FacetFilter'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8002'

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const formatCurrency = (value) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—'
  }
  return currencyFormatter.format(Number(value))
}

const formatPercent = (value) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—'
  }
  return `${Number(value).toFixed(3)}%`
}

const cryptoFormatter = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 6,
})

const formatCrypto = (value) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—'
  }
  return cryptoFormatter.format(Number(value))
}

const readMockRangeCurrent = () => {
  if (typeof window === 'undefined') return null
  const range = window.__theoneMockSnapshot?.range_current
  const start = typeof range?.start === 'string' ? range.start.slice(0, 10) : null
  const end = typeof range?.end === 'string' ? range.end.slice(0, 10) : null
  if (!start || !end) return null
  return { start, end }
}

const defaultPeriod = () => {
  const mockRange = readMockRangeCurrent()
  if (mockRange) {
    return { start: mockRange.start, end: mockRange.end }
  }
  const today = new Date()
  const periodEnd = format(today, 'yyyy-MM-dd')
  const periodStart = format(subDays(today, 30), 'yyyy-MM-dd')
  return { start: periodStart, end: periodEnd }
}

const isValidDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)

const readDateParam = (params, key, fallback) => {
  const value = params.get(key)
  return isValidDate(value) ? value : fallback
}

const toStart = (dateStr) => new Date(`${dateStr}T00:00:00Z`)
const toEndExclusive = (dateStr) => addDays(new Date(`${dateStr}T00:00:00Z`), 1)

export function LostDealsTab() {
  const defaults = useMemo(() => defaultPeriod(), [])
  const [searchParams, setSearchParams] = useSearchParams()
  const initialPeriod = useMemo(
    () => ({
      start: readDateParam(searchParams, 'a_start', defaults.start),
      end: readDateParam(searchParams, 'a_end', defaults.end),
    }),
    [searchParams, defaults]
  )

  const [period, setPeriod] = useState(() => initialPeriod)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [offset, setOffset] = useState(0)
  const [pairFilter, setPairFilter] = useState(() => {
    const assetIn = searchParams.get('asset_in') || ''
    const assetOut = searchParams.get('asset_out') || ''
    return assetIn && assetOut ? `${assetIn}/${assetOut}` : ''
  })
  const [sortConfig, setSortConfig] = useState({ key: 'time', direction: 'desc' })
  const [mode, setMode] = useState('standard')
  const limit = 200

  useEffect(() => {
    setPeriod((prev) =>
      prev.start === initialPeriod.start && prev.end === initialPeriod.end
        ? prev
        : initialPeriod
    )
  }, [initialPeriod])

  useEffect(() => {
    const assetIn = searchParams.get('asset_in') || ''
    const assetOut = searchParams.get('asset_out') || ''
    const nextPair = assetIn && assetOut ? `${assetIn}/${assetOut}` : ''
    setPairFilter((prev) => (prev === nextPair ? prev : nextPair))
  }, [searchParams])

  useEffect(() => {
    const nextParams = new URLSearchParams(searchParams)
    nextParams.set('a_start', period.start)
    nextParams.set('a_end', period.end)
    if (nextParams.toString() !== searchParams.toString()) {
      setSearchParams(nextParams, { replace: true })
    }
  }, [period.start, period.end, searchParams, setSearchParams])

  useEffect(() => {
    setOffset(0)
  }, [period.start, period.end, pairFilter, sortConfig.key, sortConfig.direction, mode])

  const fetchData = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const selectedPair = pairFilter ? pairFilter.split('/') : []
      const assetIn = selectedPair[0]
      const assetOut = selectedPair[1]
      const params = new URLSearchParams({
        period_start: toStart(period.start).toISOString(),
        period_end: toEndExclusive(period.end).toISOString(),
        limit: String(limit),
        offset: String(offset),
        sort_by: sortConfig.key,
        sort_dir: sortConfig.direction,
        mode,
      })
      if (assetIn && assetOut) {
        params.set('asset_in', assetIn)
        params.set('asset_out', assetOut)
      }
      const response = await fetch(`${API_BASE}/api/v4/lost-deals?${params.toString()}`)
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`)
      }
      const payload = await response.json()
      setData(payload)
    } catch (err) {
      setError('Failed to load lost deals.')
    } finally {
      setLoading(false)
    }
  }, [period.start, period.end, limit, offset, pairFilter, sortConfig.key, sortConfig.direction, mode])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const deals = Array.isArray(data?.deals) ? data.deals : []
  const summary = data?.summary || {}
  const pairOptions = useMemo(() => {
    const optionsMap = new Map()
    deals.forEach((deal) => {
      if (!deal?.asset_in || !deal?.asset_out) return
      const key = `${deal.asset_in}/${deal.asset_out}`
      if (!optionsMap.has(key)) {
        optionsMap.set(key, { value: key, label: key })
      }
    })
    return Array.from(optionsMap.values()).sort((a, b) => a.label.localeCompare(b.label))
  }, [deals])
  const pagination = data?.pagination || {}
  const totalItems = pagination.total_items ?? 0
  const hasNext = Boolean(pagination.has_next)
  const page = pagination.page ?? 1

  const handlePrev = () => {
    setOffset((prev) => Math.max(0, prev - limit))
  }

  const handleNext = () => {
    if (hasNext) {
      setOffset((prev) => prev + limit)
    }
  }

  const handlePairChange = (value) => {
    setPairFilter(value)
    const nextParams = new URLSearchParams(searchParams)
    if (value) {
      const [assetIn, assetOut] = value.split('/')
      nextParams.set('asset_in', assetIn)
      nextParams.set('asset_out', assetOut)
    } else {
      nextParams.delete('asset_in')
      nextParams.delete('asset_out')
    }
    setSearchParams(nextParams, { replace: true })
  }

  const sortIcon = (key) => {
    if (sortConfig.key !== key) return ''
    return sortConfig.direction === 'asc' ? '↑' : '↓'
  }

  const handleSort = (key) => {
    setSortConfig((prev) => {
      if (prev.key !== key) {
        return { key, direction: 'desc' }
      }
      if (prev.direction === 'desc') return { key, direction: 'asc' }
      return { key, direction: 'desc' }
    })
  }

  const isAnomalyMode = mode === 'anomaly'
  const totalLostVol = summary?.total_lost_volume_usd
  const winnableVol = summary?.winnable_volume_usd
  const anomaliesCount = summary?.anomalies_count
  const anomaliesVol = summary?.anomalies_volume_usd

  return (
    <div className="flex w-full flex-col gap-6">
      <header className="glass-panel grid-veil animate-rise rounded-3xl px-6 py-6 shadow-glow">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-sm uppercase tracking-[0.25em] text-muted-foreground">Competitive Intelligence</p>
            <h1 className="mt-2 text-3xl font-semibold text-foreground">Lost Deals</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Detailed history of lost auctions with required fee targets.
            </p>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-4">
          <div className="w-fit rounded-2xl border border-border/60 bg-card/60 p-4">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Period A</p>
            <div className="mt-3 flex items-center gap-3">
              <label className="flex flex-col gap-1 text-xs text-muted-foreground">
                <span className="sr-only">Start Date</span>
                <input
                  type="date"
                  value={period.start}
                  onChange={(event) =>
                    setPeriod((prev) => ({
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
                  value={period.end}
                  onChange={(event) =>
                    setPeriod((prev) => ({
                      ...prev,
                      end: event.target.value,
                    }))
                  }
                  className="rounded-lg border border-border/70 bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
              </label>
            </div>
          </div>
        </div>
      </header>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="border-border/60 bg-card/90">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Total Lost Vol</CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-lg font-semibold text-foreground">
            {formatCurrency(totalLostVol)}
          </CardContent>
        </Card>
        <Card className="border-border/60 bg-card/90">
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Winnable Vol</CardTitle>
          </CardHeader>
          <CardContent className="pt-0 text-lg font-semibold text-foreground">
            {formatCurrency(winnableVol)}
          </CardContent>
        </Card>
        <Card
          className={`border-border/60 bg-card/90 transition ${isAnomalyMode ? 'ring-1 ring-destructive/60' : 'hover:border-destructive/40'}`}
        >
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase tracking-[0.18em] text-muted-foreground">Anomalies (&gt;1%)</CardTitle>
          </CardHeader>
          <CardContent className="pt-0 flex items-center justify-between">
            <div className="text-lg font-semibold text-foreground">
              {anomaliesCount ?? '—'}
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setMode((prev) => (prev === 'anomaly' ? 'standard' : 'anomaly'))}
            >
              {isAnomalyMode ? 'Show All' : 'View'}
            </Button>
          </CardContent>
          <CardContent className="pt-0 text-xs text-muted-foreground">
            Vol: {formatCurrency(anomaliesVol)}
          </CardContent>
        </Card>
      </div>

      <Card className="border-border/60 bg-card/90 shadow-sm">
        <CardHeader className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle className="text-xl">Lost Deals</CardTitle>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground">{totalItems} rows</span>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={fetchData}
              disabled={loading}
            >
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-0">
          <div className="flex flex-wrap items-end gap-4">
            <FacetFilter
              label="Pair"
              options={pairOptions}
              value={pairFilter}
              onChange={handlePairChange}
              placeholder="All Pairs"
            />
          </div>
        </CardContent>
        <CardContent>
          {error && (
            <div className="mb-4 rounded-2xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-xs text-destructive">
              {error}
            </div>
          )}
          {loading ? (
            <div className="rounded-2xl border border-border/60 bg-muted/30 px-4 py-6 text-sm text-muted-foreground">
              Loading lost deals...
            </div>
          ) : deals.length === 0 ? (
            <div className="rounded-2xl border border-border/60 bg-muted/30 px-4 py-6 text-sm text-muted-foreground">
              No lost deals found for this period.
            </div>
          ) : (
            <TooltipProvider delayDuration={120}>
              <Table className="table-auto">
                <TableHeader className="sticky top-0 z-10 bg-card/95 backdrop-blur">
                  <TableRow className="border-border/60">
                    <TableHead className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                      <button
                        type="button"
                        onClick={() => handleSort('time')}
                        className="inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground transition hover:text-foreground"
                      >
                        <span>Date</span>
                        <span className="text-[10px] text-muted-foreground">{sortIcon('time')}</span>
                      </button>
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Time</TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Pair</TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Winner</TableHead>
                    <TableHead className="text-right text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                      <button
                        type="button"
                        onClick={() => handleSort('volume')}
                        className="inline-flex items-center justify-end gap-1 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground transition hover:text-foreground"
                      >
                        <span>Volume</span>
                        <span className="text-[10px] text-muted-foreground">{sortIcon('volume')}</span>
                      </button>
                    </TableHead>
                    <TableHead className="text-right text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="cursor-help">Fee (Current → Required)</span>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs text-left text-xs leading-relaxed">
                          <div>Current Fee % = (original_fee / our_price) * 100</div>
                          <div>Required Fee % = (required_fee / our_price) * 100</div>
                          <div>required_fee = original_fee - gap_abs</div>
                        </TooltipContent>
                      </Tooltip>
                    </TableHead>
                    <TableHead className="text-right text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Our Estimate</TableHead>
                    <TableHead className="text-right text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Winner Fact</TableHead>
                    <TableHead className="text-right text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <button
                            type="button"
                            onClick={() => handleSort('gap')}
                            className="inline-flex items-center justify-end gap-1 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground transition hover:text-foreground"
                          >
                            <span>Gap %</span>
                            <span className="text-[10px] text-muted-foreground">{sortIcon('gap')}</span>
                          </button>
                        </TooltipTrigger>
                        <TooltipContent className="max-w-xs text-left text-xs leading-relaxed">
                          <div>gap_abs = winner_price - our_price</div>
                          <div>gap_percent = (gap_abs / our_price) * 100</div>
                        </TooltipContent>
                      </Tooltip>
                    </TableHead>
                    <TableHead className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Status</TableHead>
                  </TableRow>
                </TableHeader>
              <TableBody>
                {deals.map((deal) => {
                  const winnerFull = deal?.winner_id ?? '—'
                  const winnerShort =
                    winnerFull && winnerFull.length > 25
                      ? `${winnerFull.slice(0, 25)}...`
                      : winnerFull
                  const originalFee = Number(deal?.original_fee)
                  const requiredFee = Number(deal?.required_fee)
                  const ourPrice = Number(deal?.our_price)
                  const feePct = ourPrice > 0 ? (originalFee / ourPrice) * 100 : null
                  const requiredFeePct = ourPrice > 0 ? (requiredFee / ourPrice) * 100 : null
                  const isWinnable = Number(requiredFee) > 0
                  return (
                    <TableRow
                      key={deal?.tx_hash}
                      className={
                        isWinnable
                          ? 'border-border/60 bg-success/5'
                          : 'border-border/60'
                      }
                    >
                      <TableCell className="text-sm text-foreground">
                        {deal?.created_at
                          ? format(new Date(deal.created_at), 'yyyy-MM-dd')
                          : '—'}
                      </TableCell>
                      <TableCell className="text-sm text-foreground">
                        {deal?.created_at
                          ? format(new Date(deal.created_at), 'HH:mm:ss')
                          : '—'}
                      </TableCell>
                      <TableCell className="text-sm text-foreground">
                        <div className="flex flex-col">
                          <span>{deal?.asset_in} / {deal?.asset_out}</span>
                          <span className="text-xs text-muted-foreground">
                            {deal?.asset_in_chain || '—'} → {deal?.asset_out_chain || '—'}
                          </span>
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {winnerFull && winnerFull !== '—' ? (
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <span className="cursor-help">{winnerShort}</span>
                            </TooltipTrigger>
                            <TooltipContent className="max-w-xs text-left text-xs leading-relaxed">
                              {winnerFull}
                            </TooltipContent>
                          </Tooltip>
                        ) : (
                          '—'
                        )}
                      </TableCell>
                      <TableCell className="text-right text-sm text-foreground">
                        {formatCurrency(deal?.tx_volume_usd)}
                      </TableCell>
                      <TableCell className="text-right text-sm text-foreground">
                        {formatPercent(feePct)} → {formatPercent(requiredFeePct)}
                      </TableCell>
                      <TableCell className="text-right text-sm text-foreground">
                        {formatCrypto(deal?.our_price)}
                      </TableCell>
                      <TableCell className="text-right text-sm text-foreground">
                        {formatCrypto(deal?.winner_price)}
                      </TableCell>
                      <TableCell className="text-right text-sm text-foreground">
                        {formatPercent(deal?.gap_percent)}
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant="outline"
                          className={
                            isWinnable
                              ? 'border-success/40 bg-success/15 text-success'
                              : 'border-destructive/40 bg-destructive/15 text-destructive'
                          }
                        >
                          {isWinnable ? 'Winnable' : 'Unwinnable'}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
              </Table>
            </TooltipProvider>
          )}
          <div className="mt-4 flex items-center justify-between text-xs text-muted-foreground">
            <span>Page {page}</span>
            <div className="flex items-center gap-2">
              <Button type="button" variant="secondary" size="sm" onClick={handlePrev} disabled={offset === 0}>
                Prev
              </Button>
              <Button type="button" variant="secondary" size="sm" onClick={handleNext} disabled={!hasNext}>
                Next
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

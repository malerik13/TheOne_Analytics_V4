import { Fragment, useCallback, useEffect, useState } from 'react'
import { AlertTriangle, ArrowDownRight, ArrowUpRight, ChevronDown, ChevronRight, Download, Minus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import {
  formatDeltaDisplay,
  formatDisplayValue,
  getDisplay,
  formatMetric,
  getDeltaTone,
  getStatus,
} from '@/metrics/metricsConfig'
import { cn } from '@/lib/utils'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8002'
const VENUE_LIMIT = 20

const statusForDelta = (metricKey, current, base) => {
  const status = getStatus(metricKey, base?.[metricKey], current?.[metricKey])
  if (!status) {
    // Check if pair exists in A but not B
    if (current && !base) {
      return {
        label: 'New',
        tone: 'border-primary/40 bg-primary/15 text-primary',
        icon: <ArrowUpRight className="h-4 w-4" />,
      }
    }
    // Check if pair exists in B but not A
    if (!current && base) {
      return {
        label: 'Dropped',
        tone: 'border-destructive/40 bg-destructive/15 text-destructive',
        icon: <Minus className="h-4 w-4" />,
      }
    }
    // Both exist but delta cannot be calculated
    return {
      label: 'New Data',
      tone: 'border-border/70 bg-muted/40 text-muted-foreground',
      icon: <Minus className="h-4 w-4" />,
    }
  }
  if (status === 'Improved') {
    return {
      label: 'Improved',
      tone: 'border-success/40 bg-success/15 text-success',
      icon: <ArrowDownRight className="h-4 w-4" />,
    }
  }
  if (status === 'Worsened') {
    return {
      label: 'Worsened',
      tone: 'border-destructive/40 bg-destructive/15 text-destructive',
      icon: <ArrowUpRight className="h-4 w-4" />,
    }
  }
  return {
    label: 'Stable',
    tone: 'border-secondary/40 bg-secondary/10 text-secondary',
    icon: <Minus className="h-4 w-4" />,
  }
}

const csvEscape = (value) => {
  const str = value == null ? '' : String(value)
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

const toCount = (value) => {
  const num = Number(value)
  return Number.isFinite(num) ? Math.trunc(num) : null
}



const SortableHeader = ({ label, sortKey, onSort, sortIcon, tooltip, align = 'left' }) => {
  const trigger = (
    <button
      type="button"
      onClick={() => onSort(sortKey)}
      className={cn(
        'inline-flex items-center gap-1 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground transition hover:text-foreground',
        align === 'right' && 'justify-end text-right'
      )}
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

export function PairsGrid({
  pairs,
  isCompareMode,
  sortIcon,
  onSort,
  formatNumber,
  formatPercent,
  error,
  loading,
  showAnomaliesOnly,
  pairLinkParams,
  venuesPeriodStart,
  venuesPeriodEnd,
  showNetProfit = false,
}) {
  const [expandedRows, setExpandedRows] = useState({})
  const [venuesCache, setVenuesCache] = useState({})
  const [deepDiveCache, setDeepDiveCache] = useState({})
  const [deepDiveSelections, setDeepDiveSelections] = useState({})
  const safePairs = Array.isArray(pairs) ? pairs : []
  const visiblePairs = showAnomaliesOnly
    ? safePairs.filter((pair) => pair?.is_anomaly)
    : safePairs
  const netProfitVisible = Boolean(showNetProfit)
  const statusColumnCount = isCompareMode ? 1 : 0
  const baseColumnCount = 12
  const columnCount = baseColumnCount + statusColumnCount - (netProfitVisible ? 0 : 1)
  const formatVenueOrderTypeCounts = (venue) => {
    const marketOrders = toCount(venue?.market_orders)
    const limitOrders = toCount(venue?.limit_orders)
    const parts = []
    if (marketOrders && marketOrders > 0) {
      parts.push(`M: ${formatNumber(marketOrders)}`)
    }
    if (limitOrders && limitOrders > 0) {
      parts.push(`L: ${formatNumber(limitOrders)}`)
    }
    if (parts.length) {
      return parts.join(' / ')
    }
    return `M: ${formatNumber(venue?.match_count ?? venue?.core_orders)}`
  }

  const formatShare = (value) => {
    if (value === null || value === undefined || Number.isNaN(Number(value))) {
      return '—'
    }
    return `${(Number(value) * 100).toFixed(1)}%`
  }

  const formatShareDelta = (baseValue, currentValue) => {
    if (baseValue === null || baseValue === undefined || currentValue === null || currentValue === undefined) {
      return '(—)'
    }
    const base = Number(baseValue)
    const current = Number(currentValue)
    if (Number.isNaN(base) || Number.isNaN(current)) {
      return '(—)'
    }
    const delta = current - base
    const sign = delta > 0 ? '+' : delta < 0 ? '-' : ''
    return `(${sign}${formatShare(Math.abs(delta))})`
  }

  const formatPercentValue = (value) => {
    if (value === null || value === undefined || Number.isNaN(Number(value))) {
      return '—'
    }
    return `${Number(value).toFixed(3)}%`
  }

  const formatGapPercent = (value) => {
    if (value === null || value === undefined || Number.isNaN(Number(value))) {
      return '—'
    }
    return `${Number(value).toFixed(3)}%`
  }

  const toFiniteNumber = (value) => {
    if (value === null || value === undefined) {
      return null
    }
    const num = Number(value)
    return Number.isFinite(num) ? num : null
  }

  const signedTone = (value) => {
    if (value === null || value === undefined || Number.isNaN(Number(value))) {
      return 'text-muted-foreground'
    }
    const num = Number(value)
    if (num > 0) return 'text-success'
    if (num < 0) return 'text-destructive'
    return 'text-foreground'
  }

  const renderFillers = (count, keyPrefix) =>
    Array.from({ length: Math.max(count, 0) }, (_, index) => (
      <TableCell key={`${keyPrefix}-${index}`} />
    ))

  const fetchVenues = useCallback(
    async (pairKey, cacheKey) => {
      if (!pairKey || !venuesPeriodStart || !venuesPeriodEnd) {
        setVenuesCache((prev) => ({
          ...prev,
          [cacheKey]: {
            status: 'error',
            data: [],
            error: 'Missing period range',
          },
        }))
        return
      }
      setVenuesCache((prev) => ({
        ...prev,
        [cacheKey]: { status: 'loading', data: [], error: null },
      }))
      try {
        const params = new URLSearchParams({
          period_start: venuesPeriodStart,
          period_end: venuesPeriodEnd,
          limit: String(VENUE_LIMIT),
        })
        const res = await fetch(
          `${API_BASE}/api/v4/pairs/${encodeURIComponent(pairKey)}/venues?${params.toString()}`
        )
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const payload = await res.json()
        setVenuesCache((prev) => ({
          ...prev,
          [cacheKey]: {
            status: 'success',
            data: payload?.venues || [],
            error: null,
          },
        }))
      } catch {
        setVenuesCache((prev) => ({
          ...prev,
          [cacheKey]: {
            status: 'error',
            data: [],
            error: 'Failed to load venues',
          },
        }))
      }
    },
    [venuesPeriodStart, venuesPeriodEnd]
  )

  const fetchDeepDive = useCallback(
    async (pair, chain, cacheKey) => {
      if (!pair || !chain || !venuesPeriodStart || !venuesPeriodEnd) {
        setDeepDiveCache((prev) => ({
          ...prev,
          [cacheKey]: {
            status: 'error',
            data: null,
            error: 'Missing pair/chain/period',
          },
        }))
        return
      }
      setDeepDiveCache((prev) => ({
        ...prev,
        [cacheKey]: { status: 'loading', data: null, error: null },
      }))
      try {
        const params = new URLSearchParams({
          period_start: venuesPeriodStart,
          period_end: venuesPeriodEnd,
          asset_in: pair.asset_in,
          asset_out: pair.asset_out,
          asset_in_chain: chain.asset_in_chain,
          asset_out_chain: chain.asset_out_chain,
          group_by: 'bucket',
        })
        const res = await fetch(
          `${API_BASE}/api/v4/analytics/lost-deals/deep-dive?${params.toString()}`
        )
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        const payload = await res.json()
        setDeepDiveCache((prev) => ({
          ...prev,
          [cacheKey]: {
            status: 'success',
            data: payload,
            error: null,
          },
        }))
      } catch {
        setDeepDiveCache((prev) => ({
          ...prev,
          [cacheKey]: {
            status: 'error',
            data: null,
            error: 'Failed to load deep dive',
          },
        }))
      }
    },
    [venuesPeriodStart, venuesPeriodEnd]
  )

  useEffect(() => {
    setExpandedRows({})
    setDeepDiveCache({})
    setDeepDiveSelections({})
  }, [venuesPeriodStart, venuesPeriodEnd])

  const handleExportCSV = () => {
    if (visiblePairs.length === 0) return
    const headers = [
      'PAIR',
      'DOM VENUE',
      'VENUE SHARE',
      'ORDERS',
      'VOL ($)',
      'NEG RATE',
      'MISS P90',
      'MISS W-MEAN',
      'P90 LATENCY',
    ]
    if (netProfitVisible) {
      headers.splice(5, 0, 'NET PROFIT ($)')
    }
    if (isCompareMode) {
      headers.push('P90 LATENCY Δ', 'VENUE SHARE Δ')
    }
    headers.push('FEE ROOM', 'REC. FEE')
    const rows = visiblePairs.map((pair) => {
      const current = pair?.current ?? pair?.period_a ?? {}
      const base = pair?.base ?? pair?.period_a ?? {}
      const assetIn = pair?.asset_in ?? '—'
      const assetOut = pair?.asset_out ?? '—'
      const pairLabel = `${assetIn} -> ${assetOut}`
      const dominantVenue = current?.dominant_venue ?? 'UNKNOWN'
      const venueShare = formatShare(current?.dominant_venue_share)
      const displayP90 = pair?.displayP90
      const displayWMean = pair?.displayWMean
      const latencyValue = formatMetric('p90_latency', current?.p90_latency)
      const row = [
        pairLabel,
        dominantVenue,
        venueShare,
        formatNumber(current?.total_orders),
        formatMetric('volume_usd', current?.volume_usd),
        formatMetric('neg_rate', current?.neg_rate),
        formatDisplayValue('miss_p90', displayP90),
        formatDisplayValue('miss_w_mean', displayWMean),
        latencyValue,
      ]
      if (netProfitVisible) {
        row.splice(
          5,
          0,
          formatMetric('net_profit_usd', current?.net_profit_usd)
        )
      }
      if (isCompareMode) {
        row.push(formatDeltaDisplay('p90_latency', base?.p90_latency, current?.p90_latency))
        row.push(formatShareDelta(base?.dominant_venue_share, current?.dominant_venue_share))
      }
      const feeRoomUpper = current?.fee_room_original_fee_percent
      const feeRoomLower = current?.fee_room_required_fee_percent
      const feeRoomGap = current?.fee_room_gap_percent
      let feeRoomLabel = formatPercentValue(feeRoomGap)
      if (feeRoomUpper != null && feeRoomLower != null) {
        feeRoomLabel = `${formatPercentValue(feeRoomUpper)} → ${formatPercentValue(feeRoomLower)}`
      }
      row.push(feeRoomLabel)
      row.push(formatPercent(pair?.recommended_fee))
      return row
    })
    const csvContent = [headers, ...rows].map((row) => row.map(csvEscape).join(',')).join('\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `analytics_export_${new Date().toISOString().slice(0, 10)}.csv`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const hasPairs = visiblePairs.length > 0

  return (
    <TooltipProvider delayDuration={120}>
      <Card className="border-border/60 bg-card/90 shadow-sm">
        <CardHeader className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <CardTitle className="text-xl">Pairs Grid</CardTitle>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {showAnomaliesOnly && (
              <Badge variant="outline" className="border-warning/60 bg-warning/10 text-warning px-3 py-1 text-xs">
                🔍 Anomalies Only
              </Badge>
            )}
            {error && (
              <Badge variant="destructive" className="px-3 py-1 text-xs">
                {error}
              </Badge>
            )}
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleExportCSV}
              disabled={!hasPairs || loading}
            >
              <Download className="h-4 w-4" />
              Export
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {!loading && !hasPairs ? (
            <Card className="border-border/60 bg-muted/30 text-muted-foreground">
              <CardContent className="flex min-h-[180px] flex-col items-center justify-center gap-2 text-center">
                <p className="text-sm font-semibold">No Orders Found</p>
                <p className="text-xs">Try adjusting the date range or filters.</p>
              </CardContent>
            </Card>
          ) : (
            <Table className="table-auto">
              <TableHeader className="sticky top-0 z-20 bg-card/95 backdrop-blur">
                <TableRow className="border-border/60">
                  <TableHead>
                    <SortableHeader
                      label="Pair"
                      sortKey="sortPair"
                      onSort={onSort}
                      sortIcon={sortIcon}
                    />
                  </TableHead>
                  {isCompareMode && (
                    <TableHead className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                      Status
                    </TableHead>
                  )}
                  <TableHead>
                    <SortableHeader
                      label="Dom Venue"
                      sortKey="sortDomVenue"
                      onSort={onSort}
                      sortIcon={sortIcon}
                      tooltip="Venue with the highest match volume (USD) for this pair in the selected period. Computed from the_one_core.matches.filled_value_usd; venue derived from liquidity_source (0/NULL → UNKNOWN)."
                    />
                  </TableHead>
                  <TableHead>
                    <SortableHeader
                      label="Share"
                      sortKey="sortVenueShare"
                      onSort={onSort}
                      sortIcon={sortIcon}
                      tooltip="Share of total match volume (USD) contributed by the dominant venue: dominant_volume_usd / total_volume_usd. In Compare: Δ = Period B − Period A."
                    />
                  </TableHead>
                  <TableHead>
                    <SortableHeader
                      label="Orders"
                      sortKey="sortOrders"
                      onSort={onSort}
                      sortIcon={sortIcon}
                      tooltip="Unique solver orders (group_order_id) for this pair in the selected period."
                    />
                  </TableHead>
                  <TableHead>
                    <SortableHeader
                      label="Vol ($)"
                      sortKey="sortVolume"
                      onSort={onSort}
                      sortIcon={sortIcon}
                      tooltip="Volume USD = SUM(orders.filled_value_usd)."
                    />
                  </TableHead>
                  {netProfitVisible && (
                    <TableHead>
                      <SortableHeader
                        label="Net Profit ($)"
                        sortKey="sortProfit"
                        onSort={onSort}
                        sortIcon={sortIcon}
                        tooltip="(Exec_Out_USD - (User_Promise_USD * Filled_Ratio)) - Network_Fee_USD."
                      />
                    </TableHead>
                  )}
                  <TableHead>
                    <SortableHeader
                      label="Neg Rate"
                      sortKey="sortNegRate"
                      onSort={onSort}
                      sortIcon={sortIcon}
                      tooltip="Share of orders where (Exec - Est) / Est < -0.0001."
                    />
                  </TableHead>
                  <TableHead>
                    <SortableHeader
                      label="Miss P90"
                      sortKey="sortP90"
                      onSort={onSort}
                      sortIcon={sortIcon}
                      tooltip="P90 of (Exec_Fact - Gross_Est_Adj (TheOne Rough Estimate adjusted by filled ratio)) / Gross_Est_Adj (TheOne Rough Estimate adjusted by filled ratio)."
                    />
                  </TableHead>
                  <TableHead>
                    <SortableHeader
                      label="Miss W-Mean"
                      sortKey="sortWMean"
                      onSort={onSort}
                      sortIcon={sortIcon}
                      tooltip="SUM(Volume_usd * (Exec_Fact - Gross_Est_Adj (TheOne Rough Estimate adjusted by filled ratio)) / Gross_Est_Adj (TheOne Rough Estimate adjusted by filled ratio)) / Total_Volume."
                    />
                  </TableHead>
                  <TableHead>
                    <SortableHeader
                      label="P90 Latency"
                      sortKey="sortLatency"
                      onSort={onSort}
                      sortIcon={sortIcon}
                      tooltip="Latency v0: P90 of (closed_at - created_at) in ms."
                    />
                  </TableHead>
                  <TableHead>
                    <SortableHeader
                      label="Fee Room"
                      sortKey="sortFeeRoom"
                      onSort={onSort}
                      sortIcon={sortIcon}
                      tooltip="Lost deals only. gap_abs = winner_price - our_price; gap_percent = (gap_abs / our_price) * 100. Upper/Lower show median original_fee% vs required_fee% (required_fee = original_fee - gap_abs)."
                    />
                  </TableHead>
                  <TableHead>
                    <SortableHeader
                      label="Rec. Fee"
                      sortKey="sortRecFee"
                      onSort={onSort}
                      sortIcon={sortIcon}
                    />
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading
                  ? Array.from({ length: 6 }).map((_, index) => (
                    <TableRow key={`skeleton-${index}`} className="border-border/60">
                      <TableCell colSpan={columnCount}>
                        <div className="flex items-center gap-3">
                          <Skeleton className="h-8 w-8 rounded-full" />
                          <Skeleton className="h-4 w-[200px]" />
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                  : visiblePairs.map((pair, index) => {
                    const current = pair?.current ?? pair?.period_a ?? {}
                    const displayWMean = pair?.displayWMean
                    const displayWMeanDelta = pair?.displayWMeanDelta
                    const displayP90 = pair?.displayP90
                    const displayP90Delta = pair?.displayP90Delta
                    const base = pair?.base ?? pair?.period_a ?? {}
                    const status = statusForDelta('miss_w_mean', current, base)
                    const assetIn = pair?.asset_in ?? '—'
                    const assetOut = pair?.asset_out ?? '—'
                    const slug =
                      pair?.asset_in && pair?.asset_out
                        ? `${pair.asset_in}-${pair.asset_out}`
                        : null
                    const marketOrders = Number(current?.market_orders ?? 0)
                    const limitOrders = Number(current?.limit_orders ?? 0)
                    const hasSplit =
                      !Number.isNaN(marketOrders) &&
                      !Number.isNaN(limitOrders) &&
                      (marketOrders > 0 || limitOrders > 0)
                    const ordersTitle = hasSplit
                      ? `Market: ${formatNumber(marketOrders)} | Limit: ${formatNumber(
                        limitOrders
                      )}`
                      : undefined
                    const netProfitValue = netProfitVisible ? current?.net_profit_usd : null
                    const netProfitNumber = Number(netProfitValue)
                    const hasNetProfit =
                      netProfitValue !== null &&
                      netProfitValue !== undefined &&
                      !Number.isNaN(netProfitNumber)
                    const netProfitTone = hasNetProfit
                      ? netProfitNumber < 0
                        ? 'border-destructive/40 bg-destructive/15 text-destructive'
                        : netProfitNumber > 0
                          ? 'border-success/40 bg-success/15 text-success'
                          : 'border-secondary/40 bg-secondary/10 text-secondary'
                      : 'border-border/60 bg-muted/30 text-muted-foreground'
                    const latencyValue = current?.p90_latency
                    const latencyNumber = Number(latencyValue)
                    const latencyClass =
                      latencyValue === null ||
                        latencyValue === undefined ||
                        Number.isNaN(latencyNumber)
                        ? 'text-muted-foreground'
                        : latencyNumber > 15000
                          ? 'text-destructive font-semibold'
                          : 'text-foreground'
                    const feeRoomGap = current?.fee_room_gap_percent
                    const feeRoomUpper = current?.fee_room_original_fee_percent
                    const feeRoomLower = current?.fee_room_required_fee_percent
                    const feeRoomWinnable = current?.fee_room_winnable_volume_usd
                    const feeRoomLost = current?.fee_room_total_lost_volume_usd
                    const feeRoomLostValue = Number(feeRoomLost)
                    const hasLostDeals =
                      Number.isFinite(feeRoomLostValue) && feeRoomLostValue > 0
                    const feeRoomLowerNum = Number(feeRoomLower)
                    const isFeeRoomWinnable =
                      Number.isFinite(feeRoomLowerNum) && feeRoomLowerNum > 0
                    const feeRoomTone = !hasLostDeals
                      ? 'border-border/60 bg-muted/30 text-muted-foreground'
                      : isFeeRoomWinnable
                        ? 'border-success/40 bg-success/15 text-success'
                        : 'border-destructive/40 bg-destructive/15 text-destructive'
                    let feeRoomLabel = '—'
                    if (!hasLostDeals) {
                      feeRoomLabel = 'No Loss'
                    } else if (feeRoomUpper != null && feeRoomLower != null) {
                      feeRoomLabel = `${formatPercentValue(feeRoomUpper)} → ${formatPercentValue(feeRoomLower)}`
                    } else if (feeRoomGap != null) {
                      feeRoomLabel = `Room: ${formatPercentValue(feeRoomGap)}`
                    }
                    const feeRoomTooltip = !hasLostDeals
                      ? 'No lost deals in selected period.'
                      : `Gap: ${formatPercentValue(feeRoomGap)} • Current: ${formatPercentValue(
                        feeRoomUpper
                      )} • Target: ${formatPercentValue(
                        feeRoomLower
                      )} • Winnable: ${formatMetric(
                        'volume_usd',
                        feeRoomWinnable
                      )}`
                    const isAnomaly = Boolean(pair?.is_anomaly)
                    const anomalyReasons = Array.isArray(pair?.anomaly_reasons)
                      ? pair.anomaly_reasons
                      : []
                    const anomalyLabel =
                      anomalyReasons.length > 0 ? anomalyReasons.join(', ') : 'Anomaly'
                    const rowKey =
                      pair?.pair_key ?? `${assetIn}-${assetOut}-${pair?.group_order_id ?? index}`
                    const pairHref =
                      slug && pairLinkParams
                        ? `/pair/${slug}?${pairLinkParams}`
                        : slug
                          ? `/pair/${slug}`
                          : null
                    const pairKey = pair?.pair_key ?? slug
                    const cacheKey =
                      pairKey && venuesPeriodStart && venuesPeriodEnd
                        ? `${pairKey}:${venuesPeriodStart}:${venuesPeriodEnd}`
                        : null
                    const cacheEntry = cacheKey ? venuesCache[cacheKey] : null
                    const venues = Array.isArray(cacheEntry?.data) ? cacheEntry.data : []
                    const isExpanded = pairKey ? Boolean(expandedRows[pairKey]) : false
                    const toggleDisabled = !pairKey || !venuesPeriodStart || !venuesPeriodEnd
                    const isLoadingVenues = !cacheEntry || cacheEntry?.status === 'loading'
                    const venueError = cacheEntry?.status === 'error' ? cacheEntry?.error : null
                    const emptyVenues =
                      cacheEntry?.status === 'success' && venues.length === 0
                    const chainPairs = Array.isArray(current?.chain_pairs)
                      ? current.chain_pairs
                      : []
                    const chainOptions = chainPairs
                      .filter((chain) => chain?.asset_in_chain || chain?.asset_out_chain)
                      .map((chain) => {
                        const key = `${chain.asset_in_chain ?? '—'}>${chain.asset_out_chain ?? '—'}`
                        const count = Number(chain?.count ?? 0)
                        return {
                          key,
                          label: `${chain.asset_in_chain ?? '—'} → ${chain.asset_out_chain ?? '—'}`,
                          asset_in_chain: chain.asset_in_chain,
                          asset_out_chain: chain.asset_out_chain,
                          hasData: chain?.has_data === true,
                          count: Number.isFinite(count) ? count : 0,
                        }
                      })
                    const activeChainOptions = chainOptions.filter((chain) => chain.hasData)
                    const inactiveChainOptions = chainOptions.filter((chain) => !chain.hasData)
                    const firstPreferredChain = activeChainOptions[0] || chainOptions[0] || null
                    const selectedChainKey =
                      deepDiveSelections[pairKey] || firstPreferredChain?.key || null
                    const selectedChain =
                      chainOptions.find((chain) => chain.key === selectedChainKey) || null
                    const deepDiveCacheKey =
                      pairKey && selectedChainKey && venuesPeriodStart && venuesPeriodEnd
                        ? `${pairKey}:${selectedChainKey}:${venuesPeriodStart}:${venuesPeriodEnd}`
                        : null
                    const deepDiveEntry = deepDiveCacheKey
                      ? deepDiveCache[deepDiveCacheKey]
                      : null
                    const deepDiveLoading = deepDiveEntry?.status === 'loading'
                    const deepDiveError = deepDiveEntry?.status === 'error' ? deepDiveEntry?.error : null
                    const deepDiveGroups = deepDiveEntry?.data?.groups || {}
                    const handleToggle = () => {
                      if (!pairKey) return
                      const willExpand = !isExpanded
                      setExpandedRows((prev) => ({ ...prev, [pairKey]: willExpand }))
                      if (willExpand && cacheKey && !venuesCache[cacheKey]) {
                        fetchVenues(pairKey, cacheKey)
                      }
                      const loadChain = selectedChain
                      const loadCacheKey =
                        pairKey && loadChain?.key && venuesPeriodStart && venuesPeriodEnd
                          ? `${pairKey}:${loadChain.key}:${venuesPeriodStart}:${venuesPeriodEnd}`
                          : null
                      if (willExpand && loadChain && loadCacheKey && !deepDiveCache[loadCacheKey]) {
                        fetchDeepDive(pair, loadChain, loadCacheKey)
                      }
                    }
                    const handleChainChange = (event) => {
                      const nextKey = event.target.value
                      setDeepDiveSelections((prev) => ({ ...prev, [pairKey]: nextKey }))
                      const nextChain = chainOptions.find((chain) => chain.key === nextKey)
                      const nextCacheKey =
                        pairKey && nextKey && venuesPeriodStart && venuesPeriodEnd
                          ? `${pairKey}:${nextKey}:${venuesPeriodStart}:${venuesPeriodEnd}`
                          : null
                      if (nextCacheKey && !deepDiveCache[nextCacheKey]) {
                        fetchDeepDive(pair, nextChain, nextCacheKey)
                      }
                    }
                    return (
                      <Fragment key={rowKey}>
                        <TableRow
                          className={cn(
                            'border-border/60 hover:bg-muted/40',
                            isExpanded && 'bg-primary/5'
                          )}
                        >
                          <TableCell className="py-4">
                            <div className="flex items-center gap-3">
                              {isAnomaly && (
                                <Tooltip>
                                  <TooltipTrigger asChild>
                                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-warning/40 bg-warning/10 text-warning">
                                      <AlertTriangle className="h-3.5 w-3.5" />
                                    </span>
                                  </TooltipTrigger>
                                  <TooltipContent className="max-w-xs text-left text-xs leading-relaxed">
                                    {anomalyLabel}
                                  </TooltipContent>
                                </Tooltip>
                              )}
                              {pairHref ? (
                                <Link
                                  to={pairHref}
                                  className="text-sm font-semibold text-foreground transition hover:text-primary"
                                >
                                  {assetIn} / {assetOut}
                                </Link>
                              ) : (
                                <span className="text-sm font-semibold text-foreground">
                                  {assetIn} / {assetOut}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          {isCompareMode && (
                            <TableCell>
                              <Badge
                                variant="outline"
                                className={cn('gap-2 px-3 py-1 text-xs', status.tone)}
                              >
                                {status.icon}
                                {status.label}
                              </Badge>
                            </TableCell>
                          )}
                          <TableCell className="text-sm text-foreground">
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={handleToggle}
                                disabled={toggleDisabled}
                                aria-expanded={isExpanded}
                                aria-label="Toggle venues"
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
                              <span>{current?.dominant_venue ?? 'UNKNOWN'}</span>
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-foreground">
                            <div className="flex flex-col">
                              <span>{formatShare(current?.dominant_venue_share)}</span>
                              {isCompareMode && (
                                <span className="text-xs text-muted-foreground">
                                  {formatShareDelta(
                                    base?.dominant_venue_share,
                                    current?.dominant_venue_share
                                  )}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell title={ordersTitle}>
                            <div className="flex flex-col">
                              <span className="text-sm text-foreground">
                                {formatNumber(current?.total_orders)}
                              </span>
                              {hasSplit && (
                                <span className="text-xs text-muted-foreground">
                                  {formatNumber(marketOrders)} M / {formatNumber(limitOrders)} L
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-foreground">
                            {formatMetric('volume_usd', current?.volume_usd)}
                          </TableCell>
                          {netProfitVisible && (
                            <TableCell>
                              <Badge variant="outline" className={cn('px-3 py-1', netProfitTone)}>
                                {formatMetric('net_profit_usd', current?.net_profit_usd)}
                              </Badge>
                            </TableCell>
                          )}
                          <TableCell className="text-sm text-foreground">
                            {formatMetric('neg_rate', current?.neg_rate)}
                          </TableCell>
                          <TableCell className="text-sm text-foreground">
                            <div className="flex flex-col">
                              <span className={signedTone(displayP90)}>
                                {formatDisplayValue('miss_p90', displayP90)}
                              </span>
                              {isCompareMode && (
                                <span className={cn('text-xs', signedTone(displayP90Delta))}>
                                  {displayP90Delta == null
                                    ? '(—)'
                                    : `(${formatDisplayValue('miss_p90', displayP90Delta)})`}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-sm text-foreground">
                            <div className="flex flex-col">
                              <span className={signedTone(displayWMean)}>
                                {formatDisplayValue('miss_w_mean', displayWMean)}
                              </span>
                              {isCompareMode && (
                                <span className={cn('text-xs', signedTone(displayWMeanDelta))}>
                                  {displayWMeanDelta == null
                                    ? '(—)'
                                    : `(${formatDisplayValue('miss_w_mean', displayWMeanDelta)})`}
                                </span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className={cn('text-sm', latencyClass)}>
                            <div className="flex flex-col">
                              <span>{formatMetric('p90_latency', current?.p90_latency)}</span>
                              {isCompareMode && (
                                <span
                                  className={cn(
                                    'text-xs',
                                    getDeltaTone(
                                      'p90_latency',
                                      base?.p90_latency,
                                      current?.p90_latency
                                    )
                                  )}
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
                          <TableCell>
                            <Tooltip>
                              <TooltipTrigger asChild>
                                <Badge variant="outline" className={cn('px-3 py-1 text-xs', feeRoomTone)}>
                                  {feeRoomLabel}
                                </Badge>
                              </TooltipTrigger>
                              <TooltipContent className="max-w-xs text-left text-xs leading-relaxed">
                                {feeRoomTooltip}
                              </TooltipContent>
                            </Tooltip>
                          </TableCell>
                          <TableCell className="text-sm text-foreground">
                            {formatPercent(pair?.recommended_fee)}
                          </TableCell>
                        </TableRow>
                        <TableRow className="border-none">
                          <TableCell colSpan={columnCount} className="p-0">
                            <div
                              className={cn(
                                'overflow-hidden transition-[max-height,opacity] duration-350 ease-out motion-reduce:transition-none',
                                isExpanded ? 'max-h-[1600px] opacity-100' : 'max-h-0 opacity-0'
                              )}
                              aria-hidden={!isExpanded}
                            >
                              <div
                                className={cn(
                                  'rounded-xl border bg-card/90 shadow-[0_0_24px_rgba(157,80,255,0.12)]',
                                  isExpanded
                                    ? 'border-primary/30 p-2'
                                    : 'border-transparent p-0'
                                )}
                              >
                                <Table className="table-auto">
                                  <TableBody>
                                    <TableRow className="border-border/60 bg-muted/20">
                                      <TableCell className="py-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
                                        Venues
                                      </TableCell>
                                      {isCompareMode && <TableCell />}
                                      {renderFillers(
                                        columnCount - 1 - statusColumnCount,
                                        `${rowKey}-venues`
                                      )}
                                    </TableRow>
                                    <TableRow className="border-border/60 bg-muted/10">
                                      <TableCell />
                                      {isCompareMode && <TableCell />}
                                      <TableCell className="py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        Venue
                                      </TableCell>
                                      <TableCell className="py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        Share
                                      </TableCell>
                                      <TableCell className="py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        Orders
                                      </TableCell>
                                      <TableCell className="py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        Vol ($)
                                      </TableCell>
                                      {netProfitVisible && (
                                        <TableCell className="py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                          Net Profit ($)
                                        </TableCell>
                                      )}
                                      <TableCell className="py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <span className="cursor-help">Neg rate</span>
                                          </TooltipTrigger>
                                          <TooltipContent className="max-w-xs text-left text-xs leading-relaxed">
                                            <p>neg_rate = count(gap &gt; 0) / count(samples)</p>
                                            <p>gap = target_out - actual_out</p>
                                            <p>target_out = actual_in * est_price</p>
                                            <p>miss &gt; 0 = worse than estimate</p>
                                          </TooltipContent>
                                        </Tooltip>
                                      </TableCell>
                                      <TableCell className="py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <span className="cursor-help">Miss P90</span>
                                          </TooltipTrigger>
                                          <TooltipContent className="max-w-xs text-left text-xs leading-relaxed">
                                            <p>P90(miss_pct) per-venue samples</p>
                                            <p>miss_pct = (target_out - actual_out) / target_out</p>
                                            <p>est_price = out_est / in_est from route.source</p>
                                            <p>miss &gt; 0 = worse than estimate</p>
                                          </TooltipContent>
                                        </Tooltip>
                                      </TableCell>
                                      <TableCell className="py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <span className="cursor-help">Miss W-Mean</span>
                                          </TooltipTrigger>
                                          <TooltipContent className="max-w-xs text-left text-xs leading-relaxed">
                                            <p>SUM(w * miss_pct) / SUM(w)</p>
                                            <p>w = max(filled_value_usd - network_fee_usd, 0)</p>
                                            <p>miss_pct = (target_out - actual_out) / target_out</p>
                                            <p>miss &gt; 0 = worse than estimate</p>
                                          </TooltipContent>
                                        </Tooltip>
                                      </TableCell>
                                      <TableCell className="py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                        <Tooltip>
                                          <TooltipTrigger asChild>
                                            <span className="cursor-help">P90 Latency</span>
                                          </TooltipTrigger>
                                          <TooltipContent className="max-w-xs text-left text-xs leading-relaxed">
                                            <p>P90(closed_at - created_at) in ms</p>
                                            <p>Computed from core orders matched to the venue</p>
                                          </TooltipContent>
                                        </Tooltip>
                                      </TableCell>
                                      <TableCell />
                                    </TableRow>
                                    {isLoadingVenues && (
                                      <TableRow className="border-border/60 bg-muted/10">
                                        <TableCell />
                                        {isCompareMode && <TableCell />}
                                        <TableCell className="text-sm text-muted-foreground">
                                          Loading venues...
                                        </TableCell>
                                        {renderFillers(
                                          columnCount - 2 - statusColumnCount,
                                          `${rowKey}-venues-loading`
                                        )}
                                      </TableRow>
                                    )}
                                    {!isLoadingVenues && venueError && (
                                      <TableRow className="border-border/60 bg-muted/10">
                                        <TableCell />
                                        {isCompareMode && <TableCell />}
                                        <TableCell className="text-sm text-destructive">
                                          {venueError}
                                        </TableCell>
                                        {renderFillers(
                                          columnCount - 2 - statusColumnCount,
                                          `${rowKey}-venues-error`
                                        )}
                                      </TableRow>
                                    )}
                                    {!isLoadingVenues && !venueError && emptyVenues && (
                                      <TableRow className="border-border/60 bg-muted/10">
                                        <TableCell />
                                        {isCompareMode && <TableCell />}
                                        <TableCell className="text-sm text-muted-foreground">
                                          No venues found for this period.
                                        </TableCell>
                                        {renderFillers(
                                          columnCount - 2 - statusColumnCount,
                                          `${rowKey}-venues-empty`
                                        )}
                                      </TableRow>
                                    )}
                                    {!isLoadingVenues &&
                                      !venueError &&
                                      venues.map((venue, venueIndex) => {
                                        const venueMissP90 = getDisplay(
                                          'miss_p90',
                                          venue?.miss_p90
                                        )
                                        const venueMissWMean = getDisplay(
                                          'miss_w_mean',
                                          venue?.miss_w_mean
                                        )
                                        return (
                                          <TableRow
                                            key={venue?.venue ?? `${pairKey}-${venueIndex}`}
                                            className="border-border/60 bg-muted/10"
                                          >
                                            <TableCell />
                                            {isCompareMode && <TableCell />}
                                            <TableCell className="text-sm text-foreground">
                                              {venue?.venue || 'UNKNOWN'}
                                            </TableCell>
                                            <TableCell className="text-sm text-foreground">
                                              {formatShare(venue?.volume_share)}
                                            </TableCell>
                                            <TableCell>
                                              <div className="flex flex-col">
                                                <span className="text-sm text-foreground">
                                                  {formatNumber(venue?.total_orders)}
                                                </span>
                                                <span className="text-xs text-muted-foreground">
                                                  {formatVenueOrderTypeCounts(venue)}
                                                </span>
                                              </div>
                                            </TableCell>
                                            <TableCell className="text-sm text-foreground">
                                              {formatMetric('volume_usd', venue?.volume_usd)}
                                            </TableCell>
                                            {netProfitVisible && (
                                              <TableCell className="text-sm text-muted-foreground">
                                                {formatMetric(
                                                  'net_profit_usd',
                                                  venue?.net_profit_usd
                                                )}
                                              </TableCell>
                                            )}
                                            <TableCell className="text-sm text-foreground">
                                              {formatMetric('neg_rate', venue?.neg_rate)}
                                            </TableCell>
                                            <TableCell className="text-sm text-foreground">
                                              <span className={signedTone(venueMissP90)}>
                                                {formatDisplayValue(
                                                  'miss_p90',
                                                  venueMissP90
                                                )}
                                              </span>
                                            </TableCell>
                                            <TableCell className="text-sm text-foreground">
                                              <span className={signedTone(venueMissWMean)}>
                                                {formatDisplayValue(
                                                  'miss_w_mean',
                                                  venueMissWMean
                                                )}
                                              </span>
                                            </TableCell>
                                            <TableCell className="text-sm text-foreground">
                                              {formatMetric(
                                                'p90_latency',
                                                venue?.p90_latency
                                              )}
                                            </TableCell>
                                            <TableCell className="text-sm text-muted-foreground">
                                              —
                                            </TableCell>
                                          </TableRow>
                                        )
                                      })}
                                  </TableBody>
                                </Table>
                                <div className="mt-4 rounded-lg border border-border/60 bg-muted/20 p-3">
                                  <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
                                      Deep Dive (Gap vs Risk P90)
                                    </div>
                                    {chainOptions.length > 0 ? (
                                      <select
                                        value={selectedChainKey ?? ''}
                                        onChange={handleChainChange}
                                        className="h-8 rounded-md border border-border/60 bg-background px-2 text-xs text-foreground"
                                      >
                                        {activeChainOptions.length > 0 && (
                                          <optgroup label="Active Networks">
                                            {activeChainOptions.map((chain) => (
                                              <option key={chain.key} value={chain.key}>
                                                {chain.label} ({formatNumber(chain.count)})
                                              </option>
                                            ))}
                                          </optgroup>
                                        )}
                                        {inactiveChainOptions.length > 0 && (
                                          <optgroup label="Inactive Networks">
                                            {inactiveChainOptions.map((chain) => (
                                              <option key={chain.key} value={chain.key}>
                                                {chain.label} ({formatNumber(chain.count)})
                                              </option>
                                            ))}
                                          </optgroup>
                                        )}
                                      </select>
                                    ) : (
                                      <span className="text-xs text-muted-foreground">
                                        No chain data
                                      </span>
                                    )}
                                  </div>
                                  <div className="mt-3">
                                    {deepDiveLoading && (
                                      <div className="text-xs text-muted-foreground">
                                        Loading deep dive...
                                      </div>
                                    )}
                                    {!deepDiveLoading && deepDiveError && (
                                      <div className="text-xs text-destructive">
                                        {deepDiveError}
                                      </div>
                                    )}
                                    {!deepDiveLoading &&
                                      !deepDiveError &&
                                      selectedChain &&
                                      Object.keys(deepDiveGroups).length === 0 && (
                                        <div className="text-xs text-muted-foreground">
                                          No deep dive data.
                                        </div>
                                      )}
                                    {!deepDiveLoading &&
                                      !deepDiveError &&
                                      Object.keys(deepDiveGroups).length > 0 && (
                                        <Table className="table-auto">
                                          <TableHeader>
                                            <TableRow className="border-border/60">
                                              <TableHead className="text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                Bucket
                                              </TableHead>
                                              <TableHead className="text-right text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                Count
                                              </TableHead>
                                              <TableHead
                                                title="SUM(Gap% * Vol) / SUM(Vol). Shows the average price loss weighted by money."
                                                className="text-right text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground"
                                              >
                                                Weighted Gap
                                              </TableHead>
                                              <TableHead
                                                title="The 90th percentile of execution slippage (Estimate - Fact) on WON deals only. If N/A, we haven't won enough deals on this route to calculate risk."
                                                className="text-right text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground"
                                              >
                                                Risk P90
                                              </TableHead>
                                              <TableHead
                                                title="Total volume where (Original Fee - Gap) > 0.1%. Deals we could have won profitably."
                                                className="text-right text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground"
                                              >
                                                Winnable Vol
                                              </TableHead>
                                              <TableHead className="text-right text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                                                Min / Max
                                              </TableHead>
                                            </TableRow>
                                          </TableHeader>
                                          <TableBody>
                                            {Object.entries(deepDiveGroups).map(([bucket, metrics]) => {
                                              const weightedGap = toFiniteNumber(metrics?.weighted_mean_gap)
                                              const riskP90 = toFiniteNumber(metrics?.avg_risk_p90)
                                              const hasRiskP90 = riskP90 !== null
                                              const isUnsafe =
                                                weightedGap !== null &&
                                                hasRiskP90 &&
                                                weightedGap < riskP90
                                              return (
                                                <TableRow
                                                  key={`${pairKey}-${bucket}`}
                                                  className={cn(
                                                    'border-border/60',
                                                    isUnsafe && 'bg-destructive/10'
                                                  )}
                                                >
                                                  <TableCell className="text-xs text-foreground">
                                                    <div className="flex items-center gap-2">
                                                      <span>{bucket}</span>
                                                      {metrics?.low_data && (
                                                        <Badge variant="outline" className="text-[10px]">
                                                          Low Data
                                                        </Badge>
                                                      )}
                                                    </div>
                                                  </TableCell>
                                                  <TableCell className="text-right text-xs text-foreground">
                                                    {formatNumber(metrics?.count)}
                                                  </TableCell>
                                                  <TableCell className="text-right text-xs text-foreground">
                                                    {formatGapPercent(metrics?.weighted_mean_gap)}
                                                  </TableCell>
                                                  <TableCell className="text-right text-xs text-foreground">
                                                    {hasRiskP90 ? formatGapPercent(metrics?.avg_risk_p90) : 'N/A'}
                                                  </TableCell>
                                                  <TableCell className="text-right text-xs text-foreground">
                                                    {formatMetric('volume_usd', metrics?.winnable_vol_usd)}
                                                  </TableCell>
                                                  <TableCell className="text-right text-xs text-foreground">
                                                    {formatGapPercent(metrics?.min_gap)} / {formatGapPercent(metrics?.max_gap)}
                                                  </TableCell>
                                                </TableRow>
                                              )
                                            })}
                                          </TableBody>
                                        </Table>
                                      )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      </Fragment>
                    )
                  })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </TooltipProvider>
  )
}

import { Download, ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { Link } from 'react-router-dom'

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

const csvEscape = (value) => {
  const str = value == null ? '' : String(value)
  if (str.includes('"') || str.includes(',') || str.includes('\n')) {
    return `"${str.replace(/"/g, '""')}"`
  }
  return str
}

export function PairsGrid({
  pairs,
  isCompareMode,
  sortIcon,
  onSort,
  formatNumber,
  formatCurrency,
  formatPercent,
  error,
  loading,
}) {
  const formatLatencyMs = (value) => {
    if (value === null || value === undefined || Number.isNaN(Number(value))) {
      return '—'
    }
    return `${Number(value).toFixed(0)} ms`
  }

  const handleExportCSV = () => {
    if (!pairs || pairs.length === 0) return
    const headers = [
      'PAIR',
      'ORDERS',
      'VOL ($)',
      'NET PROFIT ($)',
      'NEG RATE',
      'MISS P90',
      'MISS W-MEAN',
      'P90 LATENCY',
      'REC. FEE',
    ]
    const rows = pairs.map((pair) => {
      const current = pair.current || pair.period_a || {}
      const pairLabel = `${pair.asset_in} → ${pair.asset_out}`
      const { displayP90, displayWMean, displayWMeanDelta } = pair
      return [
        pairLabel,
        formatNumber(current.total_orders),
        formatCurrency(current.volume_usd),
        formatCurrency(current.net_profit_usd),
        formatPercent(current.neg_rate),
        formatPercent(displayP90),
        formatPercent(displayWMean),
        formatLatencyMs(current.p90_latency),
        formatPercent(pair.recommended_fee),
      ]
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

  return (
    <section className="glass-panel animate-rise rounded-3xl p-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-white">Pairs Grid</h2>
          <p className="mt-1 text-sm text-fog-400">
            Miss W-Mean delta highlights execution drift between releases.
          </p>
        </div>
        <div className="flex items-center gap-3">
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
          <button
            onClick={handleExportCSV}
            className="inline-flex items-center gap-2 rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-xs font-semibold text-gray-100 transition hover:bg-gray-700"
            type="button"
            title="Export CSV"
          >
            <Download className="h-4 w-4" />
            Export
          </button>
        </div>
      </div>
      <div className="mt-6 overflow-x-auto">
        <table className="min-w-full border-separate border-spacing-y-3 text-left text-sm">
          <thead className="text-xs uppercase tracking-[0.2em] text-fog-400">
            <tr>
              <th className="px-4 cursor-pointer select-none" onClick={() => onSort('sortPair')}>
                Pair {sortIcon('sortPair')}
              </th>
              {isCompareMode && (
                <th
                  className="px-4 cursor-pointer select-none"
                  onClick={() => onSort('sortStatusDelta')}
                >
                  Status {sortIcon('sortStatusDelta')}
                </th>
              )}
              <th
                className="px-4 cursor-pointer select-none"
                onClick={() => onSort('sortOrders')}
              >
                Orders {sortIcon('sortOrders')}
              </th>
              <th
                className="px-4 cursor-help select-none"
                title="Source: the_one_core.orders. Sum of filled_value_usd."
                onClick={() => onSort('sortVolume')}
              >
                Vol ($) {sortIcon('sortVolume')}
              </th>
              <th
                className="px-4 cursor-pointer select-none"
                onClick={() => onSort('sortProfit')}
                title="Actual_Out - Target_Net - Network_Fee"
              >
                Net Profit ($) {sortIcon('sortProfit')}
              </th>
              <th
                className="px-4 cursor-help select-none"
                title="Source: public.enriched_quote_logs. % of orders where Execution < Estimate."
                onClick={() => onSort('sortNegRate')}
              >
                Neg Rate {sortIcon('sortNegRate')}
              </th>
              <th
                className="px-4 cursor-help select-none"
                title="Source: public.enriched_quote_logs. 90th Percentile of (Exec - Est) / Est."
                onClick={() => onSort('sortP90')}
              >
                Miss P90 {sortIcon('sortP90')}
              </th>
              <th
                className="px-4 cursor-help select-none"
                title="Средневзвешенное отклонение исполнения от прогноза. Формула: Σ (Volume_usd * (Target - Executed) / Target) / Total_Volume"
                onClick={() => onSort('sortWMean')}
              >
                Miss W-Mean {sortIcon('sortWMean')}
              </th>
              <th
                className="px-4 cursor-pointer select-none"
                onClick={() => onSort('sortLatency')}
                title="P90 latency from the_one_core.orders (closed_at - created_at)"
              >
                P90 Latency {sortIcon('sortLatency')}
              </th>
              <th
                className="px-4 cursor-pointer select-none"
                onClick={() => onSort('sortRecFee')}
                title="Рекомендованная комиссия на основе риска (P90 Latency + 10% буфер). Позволяет покрыть убытки в 90% случаев."
              >
                Rec. Fee {sortIcon('sortRecFee')}
              </th>
            </tr>
          </thead>
          <tbody>
            {pairs.map((pair) => {
              const { current, displayWMean, displayWMeanDelta, displayP90, displayP90Delta } =
                pair
              const status = statusForDelta(displayWMeanDelta)
              const slug = `${pair.asset_in}-${pair.asset_out}`
              const marketOrders = Number(current.market_orders ?? 0)
              const limitOrders = Number(current.limit_orders ?? 0)
              const hasSplit =
                !Number.isNaN(marketOrders) &&
                !Number.isNaN(limitOrders) &&
                (marketOrders > 0 || limitOrders > 0)
              const ordersTitle = hasSplit
                ? `Market: ${formatNumber(marketOrders)} • Limit: ${formatNumber(limitOrders)}`
                : undefined
              const netProfitValue = current.net_profit_usd
              const netProfitNumber = Number(netProfitValue)
              const hasNetProfit =
                netProfitValue !== null &&
                netProfitValue !== undefined &&
                !Number.isNaN(netProfitNumber)
              const netProfitClass = hasNetProfit
                ? netProfitNumber < 0
                  ? 'text-rose-400 font-medium'
                  : netProfitNumber > 0
                    ? 'text-emerald-400 font-medium'
                    : 'text-fog-200'
                : 'text-fog-400'
              const latencyValue = current.p90_latency
              const latencyNumber = Number(latencyValue)
              const latencyClass =
                latencyValue === null ||
                latencyValue === undefined ||
                Number.isNaN(latencyNumber)
                  ? 'text-fog-400'
                  : latencyNumber > 15000
                    ? 'text-rose-400 font-medium'
                    : 'text-fog-200'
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
                  <td className="px-4 py-4 text-fog-200" title={ordersTitle}>
                    <div className="flex flex-col">
                      <span>{formatNumber(current.total_orders)}</span>
                      {hasSplit && (
                        <span className="text-xs text-fog-400">
                          {formatNumber(marketOrders)} M / {formatNumber(limitOrders)} L
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-4 py-4 text-fog-200">
                    {formatCurrency(current.volume_usd)}
                  </td>
                  <td className="px-4 py-4">
                    <span className={netProfitClass}>
                      {formatCurrency(current.net_profit_usd)}
                    </span>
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
                  <td className={`px-4 py-4 ${latencyClass}`}>
                    {formatLatencyMs(current.p90_latency)}
                  </td>
                  <td className="px-4 py-4">
                    <span
                      className={
                        pair.recommended_fee != null
                          ? pair.recommended_fee > 0.005
                            ? 'text-amber-300'
                            : 'text-fog-100'
                          : 'text-fog-400'
                      }
                    >
                      {formatPercent(pair.recommended_fee)}
                    </span>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

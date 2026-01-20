import { AlertTriangle } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

const KpiCard = ({ title, value, subtext, tooltip, cardTone, valueTone, onClick, clickable }) => {
  const CardWrapper = clickable ? 'button' : 'div'
  const wrapperProps = clickable
    ? {
      onClick,
      className: cn(
        'w-full text-left transition-all hover:shadow-[0_0_20px_hsl(var(--warning)/0.2)]',
        cardTone
      ),
    }
    : { className: cardTone }

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Card {...wrapperProps}>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
              {title}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className={cn('text-2xl font-semibold text-foreground', valueTone)}>{value}</p>
            {subtext && <p className="mt-1 text-xs text-muted-foreground">{subtext}</p>}
          </CardContent>
        </Card>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs text-left text-xs leading-relaxed">
        {tooltip}
      </TooltipContent>
    </Tooltip>
  )
}

export function KpiHeader({ metrics, onAnomaliesClick, showNetProfit = false }) {
  const netProfitValue = showNetProfit ? metrics.netProfit : null
  const netProfitNumber = Number(netProfitValue)
  const hasNetProfit =
    netProfitValue !== null && netProfitValue !== undefined && !Number.isNaN(netProfitNumber)
  const netProfitTone = hasNetProfit
    ? netProfitNumber < 0
      ? 'border-destructive/40'
      : netProfitNumber > 0
        ? 'border-success/40'
        : ''
    : ''
  const netProfitValueTone = hasNetProfit
    ? netProfitNumber < 0
      ? 'text-destructive'
      : netProfitNumber > 0
        ? 'text-success'
        : ''
    : ''

  const anomalyCount = metrics.anomalyCount ?? 0
  const hasAnomalies = anomalyCount > 0
  const anomalyTone = hasAnomalies
    ? 'border-warning/60 bg-warning/5 cursor-pointer'
    : 'border-border/60 bg-card/90'
  const anomalyValueTone = hasAnomalies ? 'text-warning' : 'text-muted-foreground'

  const totalOrders = metrics.totalOrders ?? 0
  const marketOrders = metrics.marketOrders ?? 0
  const limitOrders = metrics.limitOrders ?? 0
  const ordersSubtext =
    marketOrders > 0 || limitOrders > 0
      ? `Market: ${marketOrders.toLocaleString()} / Limit: ${limitOrders.toLocaleString()}`
      : null

  return (
    <TooltipProvider delayDuration={120}>
      <div
        className={cn(
          'grid gap-4 md:grid-cols-2',
          showNetProfit ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
        )}
      >
        <KpiCard
          title="Total Orders"
          value={totalOrders.toLocaleString()}
          subtext={ordersSubtext}
          tooltip="Total count of orders (status_id IN (5, 6)). Split by Market and Limit types."
        />
        <KpiCard
          title="Total Volume"
          value={metrics.totalVolumeLabel}
          tooltip="Volume USD = SUM(orders.filled_value_usd)."
        />
        {showNetProfit && (
          <KpiCard
            title="Net Profit"
            value={metrics.netProfitLabel}
            tooltip="(Exec_Out_USD - (User_Promise_USD * Filled_Ratio)) - Network_Fee_USD."
            cardTone={netProfitTone}
            valueTone={netProfitValueTone}
          />
        )}
        <KpiCard
          title="Anomalies"
          value={anomalyCount.toLocaleString()}
          tooltip="Count of pairs where P90 Latency > 15,000ms OR |Miss %| > 1% OR Net Profit < 0. Click to filter."
          cardTone={anomalyTone}
          valueTone={anomalyValueTone}
          onClick={onAnomaliesClick}
          clickable={true}
        />
      </div>
    </TooltipProvider>
  )
}

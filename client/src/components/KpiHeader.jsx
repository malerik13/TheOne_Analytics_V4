import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'

const KpiCard = ({ title, value, tooltip, cardTone, valueTone }) => (
  <Tooltip>
    <TooltipTrigger asChild>
      <Card className={cn('border-border/60 bg-card/90 shadow-sm', cardTone)}>
        <CardHeader className="pb-2">
          <CardTitle className="text-xs uppercase tracking-[0.24em] text-muted-foreground">
            {title}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className={cn('text-2xl font-semibold text-foreground', valueTone)}>{value}</p>
        </CardContent>
      </Card>
    </TooltipTrigger>
    <TooltipContent className="max-w-xs text-left text-xs leading-relaxed">
      {tooltip}
    </TooltipContent>
  </Tooltip>
)

export function KpiHeader({ metrics }) {
  const netProfitValue = metrics.netProfit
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

  return (
    <TooltipProvider delayDuration={120}>
      <div className="grid gap-4 md:grid-cols-3">
        <KpiCard
          title="Total Volume"
          value={metrics.totalVolumeLabel}
          tooltip="Volume USD = SUM(orders.filled_value_usd)."
        />
        <KpiCard
          title="Net Profit"
          value={metrics.netProfitLabel}
          tooltip="(Exec_Out_USD - (User_Promise_USD * Filled_Ratio)) - Network_Fee_USD."
          cardTone={netProfitTone}
          valueTone={netProfitValueTone}
        />
        <KpiCard
          title="Avg P90 Latency"
          value={metrics.avgLatencyLabel}
          tooltip="Average of per-pair P90 latency (closed_at - created_at, ms)."
        />
      </div>
    </TooltipProvider>
  )
}

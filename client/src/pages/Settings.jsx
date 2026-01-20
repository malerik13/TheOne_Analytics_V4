import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'

export function Settings({ showNetProfit = false, onShowNetProfitChange }) {
  const handleNetProfitChange = (nextValue) => {
    onShowNetProfitChange?.(nextValue)
  }

  return (
    <div className="flex flex-col gap-6">
      <Card className="border-border/60 bg-card/90">
        <CardHeader>
          <CardTitle>Display Settings</CardTitle>
          <CardDescription>Control experimental analytics visibility.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-foreground">Show Net Profit</p>
              <p className="text-xs text-muted-foreground">
                Metric is experimental and may be inaccurate.
              </p>
            </div>
            <Switch checked={showNetProfit} onCheckedChange={handleNetProfitChange} />
          </div>
        </CardContent>
      </Card>

      <Card className="border-border/60 bg-card/90">
        <CardHeader>
          <CardTitle>Fee Config Coming Soon</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground">
            Fee thresholds, buffers, and risk profiles will live here.
          </p>
        </CardContent>
      </Card>
    </div>
  )
}

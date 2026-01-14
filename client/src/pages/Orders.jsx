import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function Orders() {
  return (
    <Card className="border-border/60 bg-card/90">
      <CardHeader>
        <CardTitle>Orders History Coming Soon</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm text-muted-foreground">
          We are wiring full execution history and anomaly filters next.
        </p>
      </CardContent>
    </Card>
  )
}

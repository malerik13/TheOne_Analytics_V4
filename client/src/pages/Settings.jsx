import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

export function Settings() {
  return (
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
  )
}

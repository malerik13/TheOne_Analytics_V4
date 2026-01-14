import { ArrowRight } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { cn } from '@/lib/utils'

const TokenPill = ({ label, tone }) => (
  <div
    className={cn(
      'flex items-center justify-center rounded-full border px-3 py-1 text-xs font-semibold uppercase',
      tone
    )}
  >
    {label || '—'}
  </div>
)

export function RouteVisualizer({ assetIn, assetOut, matches }) {
  const venues = Array.isArray(matches)
    ? Array.from(new Set(matches.map((match) => match?.venue).filter(Boolean)))
    : []
  const displayVenues = venues.length ? venues : ['Direct / Internal']

  return (
    <Card className="border-border/60 bg-card/90">
      <CardHeader>
        <CardTitle className="text-lg">Route</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap items-center gap-3">
          <TokenPill label={assetIn} tone="border-primary/40 bg-primary/20 text-primary" />
          <ArrowRight className="h-4 w-4 text-muted-foreground" />
          <div className="flex flex-wrap items-center gap-2">
            {displayVenues.map((venue) => (
              <Badge key={venue} variant="secondary" className="bg-secondary/20 text-secondary">
                {venue}
              </Badge>
            ))}
          </div>
          <ArrowRight className="h-4 w-4 text-muted-foreground" />
          <TokenPill label={assetOut} tone="border-secondary/40 bg-secondary/20 text-secondary" />
        </div>
      </CardContent>
    </Card>
  )
}

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import timeline from '@/content/devJournalTimeline.json'

const entriesRaw = Array.isArray(timeline?.entries) ? timeline.entries : []
const entries = entriesRaw
  .map((entry, index) => ({ ...entry, __index: index }))
  .sort((a, b) => {
    const aTs = Date.parse(`${a.date}T00:00:00Z`)
    const bTs = Date.parse(`${b.date}T00:00:00Z`)
    if (Number.isFinite(aTs) && Number.isFinite(bTs) && aTs !== bTs) {
      return bTs - aTs
    }
    return a.__index - b.__index
  })

const buildRangeLabel = () => {
  if (!entries.length) return 'No entries'
  const dates = entries.map((entry) => entry.date).filter(Boolean).sort()
  if (!dates.length) return 'No entries'
  return `${dates[0]} to ${dates[dates.length - 1]}`
}

export function UpdatesPage() {
  const rangeLabel = buildRangeLabel()

  return (
    <div className="flex w-full flex-col gap-6">
      <header className="glass-panel grid-veil animate-rise rounded-3xl px-6 py-6 shadow-glow">
        <p className="text-sm uppercase tracking-[0.25em] text-muted-foreground">Project Timeline</p>
        <h1 className="mt-2 text-3xl font-semibold text-foreground">Updates</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Readable timeline generated from `docs/DEV_JOURNAL.md`.
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {entries.length.toLocaleString()} entries, range: {rangeLabel}
        </p>
      </header>

      <div className="grid gap-4">
        {entries.map((entry, index) => (
          <Card key={`${entry.date}-${entry.author}-${entry.title}-${index}`} className="border-border/60 bg-card/90 shadow-sm">
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{entry.date}</p>
                  <CardTitle className="mt-1 text-lg">{entry.title}</CardTitle>
                </div>
                <div className="rounded-full border border-border/60 bg-muted/30 px-3 py-1 text-xs uppercase tracking-[0.16em] text-muted-foreground">
                  {entry.author}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {entry.goal && (
                <p className="text-sm text-foreground">
                  <span className="font-semibold">Goal:</span> {entry.goal}
                </p>
              )}
              {Array.isArray(entry.changes) && entry.changes.length > 0 && (
                <div className="space-y-1 text-sm text-muted-foreground">
                  {entry.changes.slice(0, 5).map((change) => (
                    <p key={change}>- {change}</p>
                  ))}
                </div>
              )}
              {entry.status && (
                <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Status: {entry.status}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  )
}

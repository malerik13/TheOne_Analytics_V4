import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const sections = [
  {
    tab: 'Overview',
    route: '/',
    purpose:
      'Main execution-quality dashboard: pair metrics, anomalies, venue concentration, and period-over-period comparison.',
    inputs: 'Period A/B dates, compare mode, anomaly filter.',
    outputs:
      'Pairs grid, aggregate KPIs, venue summary, fee-room opportunities and dominant venue share.',
  },
  {
    tab: 'Orders',
    route: '/orders',
    purpose: 'Operational drill-down into solver orders and hop-by-hop execution details.',
    inputs: 'Date range, pair/venue filters, miss and latency filters, sort, pagination.',
    outputs: 'Order table, hop expansion, match-level records, route and side diagnostics.',
  },
  {
    tab: 'Lost Deals',
    route: '/lost-deals',
    purpose: 'Competitive intelligence stream of won-by-others deals and potential winnable volume.',
    inputs: 'Period, pair filter, sort, anomaly mode (>1% gap).',
    outputs:
      'Lost volume, winnable volume, anomaly volume, and deal-level fee/gap diagnostics by pair and chains.',
  },
  {
    tab: 'Alpha Report',
    route: '/reports/alpha',
    purpose: 'What-if comparison between TheOne and alternative execution assumptions.',
    inputs: 'Amount, fees, and external book snapshot.',
    outputs: 'Projected net, fees, savings, and alpha in bps.',
  },
  {
    tab: 'Settings',
    route: '/settings',
    purpose: 'Display and behavior toggles for the demo UI.',
    inputs: 'Feature flags (for example net profit visibility).',
    outputs: 'Persisted local preferences for interview demo flow.',
  },
]

const formulaRows = [
  {
    field: 'LostDeals.gap_abs',
    formula: '`gap_abs = winner_price - our_price`',
    note: 'Absolute price edge of winner vs our quote.',
  },
  {
    field: 'LostDeals.gap_percent',
    formula: '`gap_percent = (gap_abs / our_price) * 100`',
    note: 'Relative gap used for anomaly mode and risk buckets.',
  },
  {
    field: 'LostDeals.required_fee',
    formula: '`required_fee = original_fee - gap_abs`',
    note: 'Fee reduction needed to match winner price.',
  },
  {
    field: 'LostDeals.current_fee_percent',
    formula: '`current_fee_percent = (original_fee / our_price) * 100`',
    note: 'Current effective fee shown in Lost Deals table.',
  },
  {
    field: 'LostDeals.required_fee_percent',
    formula: '`required_fee_percent = (required_fee / our_price) * 100`',
    note: 'Target fee % required to be competitive.',
  },
  {
    field: 'Pairs.fee_room_gap_percent',
    formula: '`fee_room_gap_percent = fee_room_original_fee_percent - fee_room_required_fee_percent`',
    note: 'Headroom between current and required fee level on lost-deal sample.',
  },
  {
    field: 'Pairs.fee_room_winnable_volume_usd',
    formula: '`sum(tx_volume_usd where required_fee > 0)`',
    note: 'Potential recoverable volume if required fee is achievable.',
  },
  {
    field: 'Pairs.fee_room_total_lost_volume_usd',
    formula: '`sum(tx_volume_usd across lost deals sample)`',
    note: 'Total opportunity pool used for fee-room context.',
  },
  {
    field: 'Orders/Pairs.miss_pct',
    formula: '`miss_pct = (est_adj - exec_fact) / est_adj`',
    note: 'Signed execution miss ratio. Positive means worse than estimate.',
  },
  {
    field: 'Pairs.miss_w_mean',
    formula: '`miss_w_mean = Σ(miss_pct * weight) / Σ(weight)`',
    note: 'Weighted mean miss (weight is execution size/importance per order).',
  },
  {
    field: 'LostDeals Deep Dive.avg_risk_p90',
    formula: '`risk_p90 = P90(abs(gap_percent))`',
    note: 'P90 of absolute gap inside selected bucket/competitor group.',
  },
]

export function AboutPage() {
  return (
    <div className="flex w-full flex-col gap-6">
      <header className="glass-panel grid-veil animate-rise rounded-3xl px-6 py-6 shadow-glow">
        <p className="text-sm uppercase tracking-[0.25em] text-muted-foreground">Documentation</p>
        <h1 className="mt-2 text-3xl font-semibold text-foreground">About This Demo</h1>
        <p className="mt-2 max-w-4xl text-sm text-muted-foreground">
          This page explains what each tab does, how key metrics are calculated, and how mock data is produced
          for an interview-safe offline demo.
        </p>
      </header>

      <Card className="border-border/60 bg-card/90 shadow-sm">
        <CardHeader>
          <CardTitle className="text-xl">Tabs Map</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4">
          {sections.map((section) => (
            <div key={section.route} className="rounded-2xl border border-border/60 bg-muted/20 p-4">
              <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">{section.route}</p>
              <h3 className="mt-1 text-base font-semibold text-foreground">{section.tab}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{section.purpose}</p>
              <p className="mt-2 text-xs text-muted-foreground">
                Inputs: <span className="text-foreground">{section.inputs}</span>
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Outputs: <span className="text-foreground">{section.outputs}</span>
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="border-border/60 bg-card/90 shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl">Metric Formulas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {formulaRows.map((row) => (
                <div key={row.field} className="rounded-xl border border-border/60 bg-muted/20 px-3 py-2">
                  <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">{row.field}</p>
                  <p className="mt-1 font-mono text-sm text-foreground">{row.formula}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{row.note}</p>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="border-border/60 bg-card/90 shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl">Mock Data Pipeline</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm text-muted-foreground">
            <p>
              Source is real historical data from internal databases, then exported into static JSON snapshot files
              for deterministic demos.
            </p>
            <p>
              Runtime mode in this interview build does not call live APIs. The mock fetch layer serves data from
              bundled files in the browser.
            </p>
            <p>
              Regeneration can be done before deployment with scripts in `scripts/` to refresh month windows,
              volume, orders, and lost deals while keeping the same frontend behavior.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}

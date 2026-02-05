import { useMemo, useState } from 'react'
import { Calculator, TrendingUp } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

const API_BASE = import.meta.env.VITE_API_BASE || 'http://localhost:8002'

const DEFAULT_BOOK = [
  { price: '100', amount: '2000' },
  { price: '101', amount: '2000' },
  { price: '102', amount: '2000' },
]

const parseNumber = (value) => {
  if (value === null || value === undefined || value === '') return null
  const num = Number(value)
  return Number.isNaN(num) ? null : num
}

const formatUsd = (value) => {
  const num = parseNumber(value)
  if (num === null) return '—'
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 2,
  }).format(num)
}

const formatAmount = (value) => {
  const num = parseNumber(value)
  if (num === null) return '—'
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 6,
  }).format(num)
}

export function AlphaReportPage() {
  const [amountUsd, setAmountUsd] = useState('500000')
  const [feeBps, setFeeBps] = useState('10')
  const [side, setSide] = useState('BID')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)

  const mockBook = useMemo(() => DEFAULT_BOOK, [])

  const handleRun = async () => {
    setLoading(true)
    setError(null)
    setResult(null)

    try {
      const amountVal = parseNumber(amountUsd)
      const feeVal = parseNumber(feeBps)
      const priceVal = parseNumber(mockBook[0]?.price)
      const theoneFact =
        amountVal != null && priceVal != null
          ? {
              net_amount: String((amountVal / priceVal) * 1.002),
              gross_price: String(priceVal),
            }
          : null

      const payload = {
        amount_in_usd: String(amountUsd).trim(),
        side,
        coinbase_fee_bps: String(feeBps).trim(),
        coinbase_book: mockBook,
        ...(theoneFact ? { theone_fact: theoneFact } : {}),
      }

      const res = await fetch(`${API_BASE}/api/v4/reports/simulate-preview`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      setResult(data)
    } catch (err) {
      setError(err?.message || 'Failed to run simulation')
    } finally {
      setLoading(false)
    }
  }

  const savings = parseNumber(result?.savings_usd)
  const winner =
    savings == null
      ? null
      : savings > 0
        ? 'TheOne'
        : savings < 0
          ? 'Coinbase'
          : 'Tie'

  return (
    <div className="flex w-full flex-col gap-6">
      <Card className="border-border/60 bg-card/90">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-2xl">
            <Calculator className="h-5 w-5 text-primary" />
            Alpha Report (Mock)
          </CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          <label className="space-y-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
            <span>Amount ($)</span>
            <Input value={amountUsd} onChange={(e) => setAmountUsd(e.target.value)} />
          </label>
          <label className="space-y-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
            <span>Side</span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant={side === 'BID' ? 'default' : 'secondary'}
                size="sm"
                onClick={() => setSide('BID')}
              >
                Bid
              </Button>
              <Button
                type="button"
                variant={side === 'ASK' ? 'default' : 'secondary'}
                size="sm"
                onClick={() => setSide('ASK')}
              >
                Ask
              </Button>
            </div>
          </label>
          <label className="space-y-2 text-xs uppercase tracking-[0.2em] text-muted-foreground">
            <span>Fee (bps)</span>
            <Input value={feeBps} onChange={(e) => setFeeBps(e.target.value)} />
          </label>
          <div className="md:col-span-3">
            <Button type="button" onClick={handleRun} disabled={loading}>
              {loading ? 'Running...' : 'Run Simulation'}
            </Button>
          </div>
        </CardContent>
      </Card>

      {error && (
        <Card className="border-destructive/50 bg-destructive/10">
          <CardContent className="py-4 text-sm text-destructive">{error}</CardContent>
        </Card>
      )}

      {result && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="border-border/60 bg-card/90 lg:col-span-2">
            <CardHeader>
              <CardTitle className="text-lg">Execution Comparison</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="rounded-lg border border-border/60 p-4">
                <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                  Coinbase (Sim)
                </div>
                <div className="mt-2 space-y-1 text-sm">
                  <div>Net Amount: {formatAmount(result?.coinbase_exec?.net_amount)}</div>
                  <div>Gross Amount: {formatAmount(result?.coinbase_exec?.gross_amount)}</div>
                  <div>Avg Price: {formatUsd(result?.coinbase_exec?.avg_price_gross)}</div>
                  <div>Fee Paid: {formatUsd(result?.coinbase_exec?.fee_paid_usd)}</div>
                </div>
              </div>
              <div className="rounded-lg border border-border/60 p-4">
                <div className="text-xs uppercase tracking-[0.2em] text-muted-foreground">
                  TheOne (Mock)
                </div>
                <div className="mt-2 space-y-1 text-sm">
                  <div>Net Amount: {formatAmount(result?.theone_exec?.net_amount)}</div>
                  <div>Gross Amount: {formatAmount(result?.theone_exec?.gross_amount)}</div>
                  <div>Avg Price: {formatUsd(result?.theone_exec?.avg_price_gross)}</div>
                  <div>Fee Paid: {formatUsd(result?.theone_exec?.fee_paid_usd)}</div>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="border-border/60 bg-card/90">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <TrendingUp className="h-4 w-4 text-primary" />
                Winner
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <Badge
                className={cn(
                  'text-sm',
                  winner === 'TheOne' && 'bg-emerald-500/20 text-emerald-200',
                  winner === 'Coinbase' && 'bg-rose-500/20 text-rose-200',
                  winner === 'Tie' && 'bg-muted text-muted-foreground'
                )}
              >
                {winner ?? '—'}
              </Badge>
              <div className="text-sm">Savings: {formatUsd(result?.savings_usd)}</div>
              <div className="text-sm">
                Alpha (bps): {formatAmount(result?.alpha_bps)}
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}

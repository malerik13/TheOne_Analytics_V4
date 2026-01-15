const EMPTY_VALUE = '\u2014'

const ratioFormatter = (value) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return EMPTY_VALUE
  }
  const pct = Number(value) * 100
  const abs = Math.abs(pct)
  const decimals = abs < 1 ? 4 : 2
  return `${pct.toFixed(decimals)}%`
}

const currencyFormatter = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
})

const currencyFormatterFraction = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 2,
})

const currencyFormat = (value, formatter = currencyFormatter) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return EMPTY_VALUE
  }
  return formatter.format(Number(value))
}

const latencyFormatter = (value) => {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return EMPTY_VALUE
  }
  return `${Math.round(Number(value))} ms`
}

const toNumber = (value) => {
  const num = Number(value)
  return Number.isNaN(num) ? null : num
}

export const METRICS = {
  miss_p90: {
    label: 'Miss P90',
    unit: 'ratio',
    transform: (raw) => -raw,
    betterDisplay: 'higher',
    statusThreshold: 0.01,
    format: ratioFormatter,
  },
  miss_w_mean: {
    label: 'Miss W-Mean',
    unit: 'ratio',
    transform: (raw) => -raw,
    betterDisplay: 'higher',
    statusThreshold: 0.02,
    format: ratioFormatter,
  },
  neg_rate: {
    label: 'Neg Rate',
    unit: 'ratio',
    transform: (raw) => raw,
    betterDisplay: 'lower',
    format: ratioFormatter,
  },
  p90_latency: {
    label: 'P90 Latency',
    unit: 'ms',
    transform: (raw) => raw,
    betterDisplay: 'lower',
    format: latencyFormatter,
  },
  net_profit_usd: {
    label: 'Net Profit',
    unit: 'usd',
    transform: (raw) => raw,
    betterDisplay: 'higher',
    format: (value) => currencyFormat(value, currencyFormatter),
  },
  volume_usd: {
    label: 'Volume',
    unit: 'usd',
    transform: (raw) => raw,
    betterDisplay: 'higher',
    format: (value) => currencyFormat(value, currencyFormatter),
  },
  fee_usd: {
    label: 'Fee',
    unit: 'usd',
    transform: (raw) => raw,
    betterDisplay: 'lower',
    format: (value) => currencyFormat(value, currencyFormatterFraction),
  },
}

const getMetricConfig = (metricKey) => METRICS[metricKey] ?? null

export const getDisplay = (metricKey, rawValue) => {
  const metric = getMetricConfig(metricKey)
  if (!metric) {
    return toNumber(rawValue)
  }
  const numeric = toNumber(rawValue)
  if (numeric === null) {
    return null
  }
  return metric.transform ? metric.transform(numeric) : numeric
}

export const getDeltaDisplay = (metricKey, rawA, rawB) => {
  const base = getDisplay(metricKey, rawA)
  const current = getDisplay(metricKey, rawB)
  if (base === null || current === null) {
    return null
  }
  return current - base
}

export const formatDeltaDisplay = (metricKey, rawA, rawB) => {
  const delta = getDeltaDisplay(metricKey, rawA, rawB)
  if (delta === null) {
    return '(—)'
  }
  const sign = delta > 0 ? '+' : delta < 0 ? '-' : ''
  const formatted = formatDisplayValue(metricKey, Math.abs(delta))
  return `(${sign}${formatted})`
}

export const getDeltaTone = (metricKey, rawA, rawB) => {
  const delta = getDeltaDisplay(metricKey, rawA, rawB)
  if (delta === null) {
    return 'text-muted-foreground'
  }
  if (delta === 0) {
    return 'text-foreground'
  }
  const metric = getMetricConfig(metricKey)
  const betterDisplay = metric?.betterDisplay ?? 'higher'
  const improved = betterDisplay === 'lower' ? delta < 0 : delta > 0
  return improved ? 'text-success' : 'text-destructive'
}

export const formatMetric = (metricKey, rawValue) => {
  const metric = getMetricConfig(metricKey)
  if (!metric) {
    return rawValue == null ? EMPTY_VALUE : String(rawValue)
  }
  return metric.format(getDisplay(metricKey, rawValue))
}

export const formatDisplayValue = (metricKey, displayValue) => {
  const metric = getMetricConfig(metricKey)
  if (!metric) {
    return displayValue == null ? EMPTY_VALUE : String(displayValue)
  }
  return metric.format(displayValue)
}

export const getStatus = (metricKey, rawA, rawB, threshold) => {
  const delta = getDeltaDisplay(metricKey, rawA, rawB)
  if (delta === null) {
    return null
  }
  const metric = getMetricConfig(metricKey)
  const betterDisplay = metric?.betterDisplay ?? 'higher'
  const resolvedThreshold =
    threshold != null ? threshold : metric?.statusThreshold ?? 0.05
  const normalized = betterDisplay === 'lower' ? delta * -1 : delta
  if (normalized > resolvedThreshold) {
    return 'Improved'
  }
  if (normalized < -resolvedThreshold) {
    return 'Worsened'
  }
  return 'Stable'
}

export const applyServerSemantics = (meta) => {
  if (!meta || !meta.display_semantics) {
    return
  }
  const displaySemantics = meta.display_semantics
  ;['miss_p90', 'miss_w_mean'].forEach((metricKey) => {
    const metric = METRICS[metricKey]
    const overrides = displaySemantics[metricKey]
    if (!metric || !overrides) {
      return
    }
    if (overrides.transform === 'negate') {
      metric.transform = (raw) => -raw
    }
    if (overrides.better) {
      metric.betterDisplay = overrides.better
    }
    if (overrides.statusThreshold != null) {
      metric.statusThreshold = overrides.statusThreshold
    }
  })
}

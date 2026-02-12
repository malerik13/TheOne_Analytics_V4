import { MOCK_DATA, cloneMock } from './data/mockData'

const MOCK_DELAY_MS = 120

const toNumber = (value) => {
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

const toIsoDate = (value) => {
  if (!value) return null
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date.toISOString().slice(0, 10)
}

const jsonResponse = (payload, status = 200) =>
  new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'X-Mock-Api': '1',
    },
  })

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const roundTo = (value, digits = 6) => Number(Number(value).toFixed(digits))

const clamp = (value, min, max) => Math.max(min, Math.min(max, value))
const GAP_ANOMALY_THRESHOLD = 1

const extractPathname = (rawPathname) => {
  const marker = '/api/v4/'
  const idx = rawPathname.indexOf(marker)
  if (idx >= 0) {
    return rawPathname.slice(idx)
  }
  if (rawPathname.endsWith('/api/v4')) {
    return '/api/v4'
  }
  return rawPathname
}

const pickSnapshotByDate = (dateIso) => {
  const snapshots = MOCK_DATA.snapshots
  if (!dateIso) {
    return snapshots[snapshots.length - 1]
  }
  const match = snapshots.find((snapshot) => {
    const start = snapshot.range?.start
    const end = snapshot.range?.end
    return start && end && dateIso >= start && dateIso <= end
  })
  if (match) return match

  if (dateIso < snapshots[0].range.start) {
    return snapshots[0]
  }
  return snapshots[snapshots.length - 1]
}

const indexByPair = (rows) => {
  const map = new Map()
  rows.forEach((row) => {
    const key = `${row.asset_in}->${row.asset_out}`
    map.set(key, row)
  })
  return map
}

const pairKeyOf = (row) => `${row.asset_in}->${row.asset_out}`

const normalizePairKey = (raw) =>
  decodeURIComponent(raw || '')
    .replace(/-/g, '->')
    .replace(/\//g, '->')

const EXTRA_PAIR_TEMPLATES = [
  ['USDC', 'SOL'],
  ['USDT', 'ETH'],
  ['ETH', 'USDC'],
  ['BNB', 'USDT'],
  ['USDC', 'BNB'],
  ['SOL', 'ETH'],
  ['ARB', 'USDC'],
  ['AVAX', 'USDT'],
  ['BTC', 'USDT'],
  ['DOGE', 'USDT'],
  ['MATIC', 'USDC'],
  ['TRX', 'USDT'],
]

const augmentPairs = (snapshotPairs, snapshotId) => {
  const seeded = cloneMock(snapshotPairs || [])
  const byKey = new Set(seeded.map((row) => pairKeyOf(row)))
  const seedPool = seeded.length > 0 ? seeded : cloneMock(MOCK_DATA.snapshots[0]?.pairs || [])
  const shift = String(snapshotId || '').includes('baseline') ? -1 : 1
  const venues = ['BINANCE', 'BYBIT', 'GATE', 'MEXC']

  EXTRA_PAIR_TEMPLATES.forEach(([assetIn, assetOut], idx) => {
    const key = `${assetIn}->${assetOut}`
    if (byKey.has(key)) return

    const seed = seedPool[idx % seedPool.length]
    const loadFactor = 0.22 + (idx % 5) * 0.07
    const qualityFactor = 0.68 + (idx % 6) * 0.08
    const volumeBase = Number(seed?.volume_usd || 10000)
    const ordersBase = Number(seed?.total_orders || 20)
    const feeGapBase = Number(seed?.fee_room_gap_percent || 0.35)
    const dominantShare = clamp(
      Number(seed?.dominant_venue_share || 0.52) + shift * 0.03 - idx * 0.004,
      0.34,
      0.79
    )

    const totalOrders = Math.max(6, Math.round(ordersBase * loadFactor))
    const marketOrders = Math.max(1, Math.round(totalOrders * (0.18 + (idx % 4) * 0.06)))
    const limitOrders = Math.max(totalOrders - marketOrders, 1)
    const latency = Math.round(
      Math.max(260, Number(seed?.p90_latency || 1000) * (0.78 + (idx % 5) * 0.09))
    )
    const missP90 = Math.max(
      0.00005,
      Number(seed?.miss_p90 || 0.0012) * qualityFactor * (shift > 0 ? 0.95 : 1.08)
    )
    const missWMean = Math.max(
      0.00001,
      Number(seed?.miss_w_mean || 0.0004) * qualityFactor * (shift > 0 ? 0.93 : 1.1)
    )
    const negRate = clamp(
      Number(seed?.neg_rate || 0.2) * (0.82 + (idx % 5) * 0.07) + (shift > 0 ? -0.015 : 0.01),
      0.004,
      0.94
    )
    const volumeUsd = Math.max(
      1200,
      roundTo(volumeBase * loadFactor * (shift > 0 ? 1.09 : 0.94), 2)
    )
    const feesTotal = roundTo(volumeUsd * (0.00008 + (idx % 6) * 0.00001), 6)
    const netProfit = roundTo(
      volumeUsd * (0.0007 + (idx % 4) * 0.00025) * (shift > 0 ? 1.12 : 0.91),
      6
    )
    const recFee = roundTo(clamp(0.0005 + missP90 * 0.95, 0.0005, 0.012), 8)
    const dominantVenue = venues[idx % venues.length]
    const feeRoomGap = roundTo(clamp(feeGapBase * (0.86 + (idx % 5) * 0.07), 0.05, 2.4), 3)
    const feeRoomUpper = roundTo(feeRoomGap + 0.26 + (idx % 3) * 0.08, 3)
    const feeRoomLower = roundTo(Math.max(0.03, feeRoomUpper - feeRoomGap), 3)
    const lostVol = roundTo(volumeUsd * (0.11 + (idx % 4) * 0.05), 2)
    const winnableVol = roundTo(lostVol * (0.36 + (idx % 3) * 0.12), 2)
    const anomalyByLatency = latency > 15000
    const anomalyByMiss = missP90 > 0.01
    const anomalyReasons = []
    if (anomalyByLatency) anomalyReasons.push('Latency > 15000ms')
    if (anomalyByMiss) anomalyReasons.push('Miss > 1%')

    seeded.push({
      asset_in: assetIn,
      asset_out: assetOut,
      total_orders: totalOrders,
      neg_rate: roundTo(negRate, 6),
      miss_p90: roundTo(missP90, 6),
      miss_w_mean: roundTo(missWMean, 6),
      p90_latency: latency,
      market_orders: marketOrders,
      limit_orders: limitOrders,
      anomaly_count: anomalyReasons.length > 0 ? 1 : 0,
      volume_usd: volumeUsd,
      total_fees: feesTotal,
      net_profit_usd: netProfit,
      recommended_fee: recFee,
      dominant_venue: dominantVenue,
      dominant_venue_share: roundTo(dominantShare, 6),
      fee_room_gap_percent: feeRoomGap,
      fee_room_original_fee_percent: feeRoomUpper,
      fee_room_required_fee_percent: feeRoomLower,
      fee_room_winnable_volume_usd: winnableVol,
      fee_room_total_lost_volume_usd: lostVol,
      chain_pairs: [
        {
          asset_in_chain: idx % 2 === 0 ? 'ETH' : 'BSC',
          asset_out_chain: idx % 3 === 0 ? 'ETH' : 'SOLANA',
          count: Math.max(1, Math.round(totalOrders * 0.35)),
          has_data: true,
        },
        {
          asset_in_chain: 'BASE',
          asset_out_chain: 'ETH',
          count: 0,
          has_data: false,
        },
      ],
      is_anomaly: anomalyReasons.length > 0,
      anomaly_reasons: anomalyReasons,
    })
    byKey.add(key)
  })

  return seeded
}

const buildSyntheticPairVenues = (pairRow) => {
  if (!pairRow) return []

  const totalVolume = Number(pairRow.volume_usd || 0)
  const totalOrders = Number(pairRow.total_orders || 0)
  const marketOrders = Number(pairRow.market_orders || 0)
  const limitOrders = Number(pairRow.limit_orders || 0)
  const dominantShare = clamp(Number(pairRow.dominant_venue_share || 0.55), 0.38, 0.82)
  const venueNames = [
    pairRow.dominant_venue || 'BINANCE',
    'BINANCE',
    'BYBIT',
    'GATE',
    'MEXC',
  ].filter((value, index, arr) => arr.indexOf(value) === index)
  const selected = venueNames.slice(0, 3)
  const secondaryShare = (1 - dominantShare) * 0.64
  const tertiaryShare = Math.max(1 - dominantShare - secondaryShare, 0.02)
  const shares = [dominantShare, secondaryShare, tertiaryShare]

  return selected.map((venue, idx) => {
    const share = shares[idx] || 0.02
    const venueOrders = Math.max(1, Math.round(totalOrders * share))
    const venueMarket = Math.max(
      0,
      Math.round((marketOrders || Math.max(1, totalOrders * 0.2)) * share)
    )
    const venueLimit = Math.max(
      0,
      Math.round((limitOrders || Math.max(1, totalOrders * 0.8)) * share)
    )
    const volume = roundTo(totalVolume * share, 2)
    const missFactor = 0.85 + idx * 0.18
    const latencyFactor = 0.88 + idx * 0.16

    return {
      venue,
      total_orders: venueOrders,
      match_count: Math.max(1, Math.round(venueOrders * (1.2 + idx * 0.25))),
      volume_usd: volume,
      volume_share: roundTo(share, 6),
      miss_w_mean: roundTo(Number(pairRow.miss_w_mean || 0) * missFactor, 6),
      miss_p90: roundTo(Number(pairRow.miss_p90 || 0) * missFactor, 6),
      p90_latency: Math.round(Number(pairRow.p90_latency || 1000) * latencyFactor),
      net_profit_usd: roundTo(Number(pairRow.net_profit_usd || 0) * share, 6),
      market_orders: venueMarket,
      limit_orders: venueLimit,
      core_orders: venueOrders,
    }
  })
}

const quantile = (values, q) => {
  if (!Array.isArray(values) || values.length === 0) return null
  const sorted = [...values].filter(Number.isFinite).sort((a, b) => a - b)
  if (sorted.length === 0) return null
  const idx = Math.min(sorted.length - 1, Math.floor(q * (sorted.length - 1)))
  return sorted[idx]
}

const buildPairVenuesFromOrders = (pairKeyNormalized) => {
  const [baseRaw, quoteRaw] = String(pairKeyNormalized || '').split('->')
  const base = String(baseRaw || '').toUpperCase()
  const quote = String(quoteRaw || '').toUpperCase()
  if (!base || !quote) return []

  const scopedRows = (Array.isArray(MOCK_DATA.root_orders) ? MOCK_DATA.root_orders : []).filter((row) => {
    const rowBase = String(row?.asset_in || '').toUpperCase()
    const rowQuote = String(row?.asset_out || '').toUpperCase()
    const direct = rowBase === base && rowQuote === quote
    const reverse = rowBase === quote && rowQuote === base
    return direct || reverse
  })

  if (scopedRows.length === 0) return []

  const grouped = new Map()
  scopedRows.forEach((row) => {
    const venue = String(row?.venue || 'UNKNOWN').toUpperCase()
    if (!grouped.has(venue)) {
      grouped.set(venue, {
        venue,
        total_orders: 0,
        match_count: 0,
        volume_usd: 0,
        net_profit_usd: 0,
        _miss_values: [],
        _latency_values: [],
      })
    }
    const agg = grouped.get(venue)
    const volume = Math.abs(toNumber(row?.exec_out_usd) || 0)
    const miss = toNumber(row?.miss_pct)
    const latency = toNumber(row?.latency_ms)
    agg.total_orders += 1
    agg.match_count += Math.max(1, Math.round(toNumber(row?.hops_count) || 1))
    agg.volume_usd += volume
    agg.net_profit_usd += toNumber(row?.net_profit_usd) || 0
    if (miss !== null) agg._miss_values.push(miss)
    if (latency !== null) agg._latency_values.push(latency)
  })

  const rows = Array.from(grouped.values())
  const totalVolume = rows.reduce((sum, row) => sum + row.volume_usd, 0)

  return rows
    .map((row) => {
      const missWMean =
        row._miss_values.length > 0
          ? row._miss_values.reduce((sum, value) => sum + value, 0) / row._miss_values.length
          : 0
      const missP90 = quantile(row._miss_values, 0.9) ?? 0
      const latencyP90 = quantile(row._latency_values, 0.9) ?? 0
      return {
        venue: row.venue,
        total_orders: row.total_orders,
        match_count: row.match_count,
        volume_usd: roundTo(row.volume_usd, 2),
        volume_share: totalVolume > 0 ? roundTo(row.volume_usd / totalVolume, 6) : 0,
        miss_w_mean: roundTo(missWMean, 6),
        miss_p90: roundTo(missP90, 6),
        p90_latency: Math.round(latencyP90),
        net_profit_usd: roundTo(row.net_profit_usd, 6),
      }
    })
    .sort((a, b) => (toNumber(b.volume_usd) || 0) - (toNumber(a.volume_usd) || 0))
}

const mergePairs = (periodA, periodB) => {
  const mapA = indexByPair(periodA)
  const mapB = indexByPair(periodB)
  const keys = Array.from(new Set([...mapA.keys(), ...mapB.keys()])).sort()
  return keys.map((key) => {
    const a = mapA.get(key) || null
    const b = mapB.get(key) || null
    return {
      pair_key: key,
      asset_in: b?.asset_in ?? a?.asset_in ?? '',
      asset_out: b?.asset_out ?? a?.asset_out ?? '',
      period_a: a,
      period_b: b,
      delta: {
        neg_rate: a && b ? b.neg_rate - a.neg_rate : null,
        miss_p90: a && b ? b.miss_p90 - a.miss_p90 : null,
        miss_w_mean: a && b ? b.miss_w_mean - a.miss_w_mean : null,
        p90_latency: a && b ? b.p90_latency - a.p90_latency : null,
        total_orders: a && b ? b.total_orders - a.total_orders : null,
        dominant_venue_share:
          a && b ? b.dominant_venue_share - a.dominant_venue_share : null,
      },
    }
  })
}

const buildPairsPayload = (url) => {
  const aStart = toIsoDate(url.searchParams.get('period_a_start'))
  const bStart = toIsoDate(url.searchParams.get('period_b_start'))
  const snapshotA = pickSnapshotByDate(aStart)
  const snapshotB = bStart ? pickSnapshotByDate(bStart) : null

  const periodA = augmentPairs(snapshotA.pairs, snapshotA.id)
  const periodB = snapshotB ? augmentPairs(snapshotB.pairs, snapshotB.id) : []

  return {
    period_a: periodA,
    period_b: periodB,
    pairs: mergePairs(periodA, periodB),
    meta: {
      metric_semantics: {
        miss_p90: {
          unit: 'ratio',
          better: 'lower',
          description: 'P90 of (Gross_Est_Adj - Exec_Fact) / Gross_Est_Adj.',
        },
        miss_w_mean: {
          unit: 'ratio',
          better: 'lower',
          description: 'Weighted mean of (Gross_Est_Adj - Exec_Fact) / Gross_Est_Adj.',
        },
        neg_rate: {
          unit: 'ratio',
          better: 'lower',
          description: 'Share of negative outcomes based on adjusted estimate.',
        },
      },
      display_semantics: {
        miss_p90: {
          transform: 'negate',
          better: 'higher',
        },
        miss_w_mean: {
          transform: 'negate',
          better: 'higher',
        },
      },
      baseline_contract: {
        compare_delta: 'Period B - Period A',
        period_a: snapshotA.period_label,
        period_b: snapshotB?.period_label ?? null,
      },
      mock_info: {
        enabled: true,
        snapshot: MOCK_DATA.snapshot,
        selected_period_a: snapshotA.id,
        selected_period_b: snapshotB?.id ?? null,
      },
    },
  }
}

const mergeVenuesCompare = (venuesA, venuesB) => {
  const mapA = new Map(venuesA.map((row) => [row.venue, row]))
  const mapB = new Map(venuesB.map((row) => [row.venue, row]))
  const keys = Array.from(new Set([...mapA.keys(), ...mapB.keys()])).sort()

  return keys.map((venue) => {
    const a = mapA.get(venue) || null
    const b = mapB.get(venue) || null
    return {
      venue,
      period_a: a,
      period_b: b,
      delta: {
        total_orders: a && b ? b.total_orders - a.total_orders : null,
        match_count: a && b ? b.match_count - a.match_count : null,
        volume_usd: a && b ? b.volume_usd - a.volume_usd : null,
        volume_share: a && b ? b.volume_share - a.volume_share : null,
        p90_latency: a && b ? b.p90_latency - a.p90_latency : null,
      },
    }
  })
}

const buildVenuesPayload = (url, compareMode) => {
  if (!compareMode) {
    const start = toIsoDate(url.searchParams.get('period_start'))
    const snapshot = pickSnapshotByDate(start)
    return {
      venues: cloneMock(snapshot.venues),
      meta: {
        mock_info: {
          enabled: true,
          snapshot: snapshot.id,
        },
      },
    }
  }

  const startA = toIsoDate(url.searchParams.get('period_a_start'))
  const startB = toIsoDate(url.searchParams.get('period_b_start'))
  const snapshotA = pickSnapshotByDate(startA)
  const snapshotB = pickSnapshotByDate(startB)

  return {
    venues: mergeVenuesCompare(snapshotA.venues, snapshotB.venues),
    meta: {
      mock_info: {
        enabled: true,
        snapshot_a: snapshotA.id,
        snapshot_b: snapshotB.id,
      },
    },
  }
}

const buildPairVenuesPayload = (pairKey, url) => {
  const normalized = normalizePairKey(pairKey)
  const explicit = MOCK_DATA.pair_venues[normalized]
  if (explicit) {
    return {
      pair_key: normalized,
      venues: cloneMock(explicit),
      meta: {
        mock_info: {
          enabled: true,
          source: 'fixture',
        },
      },
    }
  }

  const periodStart = toIsoDate(url.searchParams.get('period_start'))
  const snapshot = pickSnapshotByDate(periodStart)
  const rows = augmentPairs(snapshot.pairs, snapshot.id)
  const pairRow = rows.find((row) => pairKeyOf(row) === normalized) || null
  let venues = buildSyntheticPairVenues(pairRow)
  let source = pairRow ? 'generated' : 'empty'
  if (!venues.length) {
    venues = buildPairVenuesFromOrders(normalized)
    if (venues.length) {
      source = 'orders_snapshot'
    }
  }

  return {
    pair_key: normalized,
    venues,
    meta: {
      mock_info: {
        enabled: true,
        source,
        snapshot: snapshot.id,
      },
    },
  }
}

const buildDeepDivePayload = (url) => {
  const assetIn = (url.searchParams.get('asset_in') || '').toUpperCase()
  const assetOut = (url.searchParams.get('asset_out') || '').toUpperCase()
  const inChain = (url.searchParams.get('asset_in_chain') || '').toUpperCase()
  const outChain = (url.searchParams.get('asset_out_chain') || '').toUpperCase()
  const groupBy = (url.searchParams.get('group_by') || 'bucket').toLowerCase()

  const key = `${assetIn}->${assetOut}|${inChain}>${outChain}`
  const payload = MOCK_DATA.deep_dive[key]
  if (payload?.groups) {
    return {
      group_by: payload.group_by || groupBy,
      asset_in: assetIn,
      asset_out: assetOut,
      asset_in_chain: inChain,
      asset_out_chain: outChain,
      groups: cloneMock(payload.groups),
    }
  }

  const filteredRows = cloneMock(MOCK_DATA.lost_deals || []).filter((row) => {
    const inOk = String(row.asset_in || '').toUpperCase() === assetIn
    const outOk = String(row.asset_out || '').toUpperCase() === assetOut
    const inChainOk =
      !inChain || String(row.asset_in_chain || '').toUpperCase() === inChain
    const outChainOk =
      !outChain || String(row.asset_out_chain || '').toUpperCase() === outChain
    return inOk && outOk && inChainOk && outChainOk
  })

  const bucketKey = (volume) => {
    const vol = toNumber(volume) || 0
    if (vol < 1000) return '0-1k'
    if (vol < 10000) return '1k-10k'
    if (vol < 100000) return '10k-100k'
    if (vol < 1000000) return '100k-1m'
    return '1m+'
  }

  const grouped = new Map()
  filteredRows.forEach((row) => {
    const gk =
      groupBy === 'competitor'
        ? String(row.winner_id || 'UNKNOWN')
        : bucketKey(row.tx_volume_usd)
    if (!grouped.has(gk)) grouped.set(gk, [])
    grouped.get(gk).push(row)
  })

  const groups = {}
  grouped.forEach((rows, gk) => {
    const volumes = rows.map((row) => toNumber(row.tx_volume_usd) || 0)
    const gaps = rows.map((row) => toNumber(row.gap_percent) || 0)
    const totalVol = volumes.reduce((sum, value) => sum + value, 0)
    const weightedGap =
      totalVol > 0
        ? rows.reduce(
            (sum, row) =>
              sum + (toNumber(row.gap_percent) || 0) * (toNumber(row.tx_volume_usd) || 0),
            0
          ) / totalVol
        : 0
    const sortedAbsGap = [...gaps]
      .map((value) => Math.abs(value))
      .sort((a, b) => a - b)
    const p90Index =
      sortedAbsGap.length === 0
        ? 0
        : Math.min(sortedAbsGap.length - 1, Math.floor(0.9 * (sortedAbsGap.length - 1)))
    const riskP90 = sortedAbsGap[p90Index] || 0
    const winnableVol = rows
      .filter((row) => (toNumber(row.required_fee) || 0) > 0)
      .reduce((sum, row) => sum + (toNumber(row.tx_volume_usd) || 0), 0)

    groups[gk] = {
      count: rows.length,
      total_volume_usd: roundTo(totalVol, 2),
      weighted_mean_gap: roundTo(weightedGap, 4),
      avg_risk_p90: roundTo(riskP90, 4),
      winnable_vol_usd: roundTo(winnableVol, 2),
      min_gap: rows.length ? roundTo(Math.min(...gaps), 4) : 0,
      max_gap: rows.length ? roundTo(Math.max(...gaps), 4) : 0,
      low_data: rows.length < 10,
    }
  })

  return {
    group_by: groupBy,
    asset_in: assetIn,
    asset_out: assetOut,
    asset_in_chain: inChain,
    asset_out_chain: outChain,
    groups,
  }
}

const parseSortSpec = (value) => {
  if (!value) {
    return { field: 'time', direction: 'desc' }
  }
  const [fieldRaw, directionRaw] = value.split('_')
  return {
    field: fieldRaw || 'time',
    direction: directionRaw === 'asc' ? 'asc' : 'desc',
  }
}

const extractPairTokens = (order) => {
  const rawPair = String(order?.pair_slug || order?.pair || '').trim()
  if (rawPair) {
    const normalized = rawPair
      .replace(/→/g, '-')
      .replace(/->/g, '-')
      .replace(/\//g, '-')
      .replace(/\s+/g, '')
    const parts = normalized.split('-').filter(Boolean)
    if (parts.length >= 2) {
      return { base: parts[0].toUpperCase(), quote: parts[1].toUpperCase() }
    }
  }
  const base = String(order?.asset_in || '').trim().toUpperCase()
  const quote = String(order?.asset_out || '').trim().toUpperCase()
  if (base && quote) {
    return { base, quote }
  }
  return null
}

const pairSlugFromOrder = (order) => {
  const tokens = extractPairTokens(order)
  if (!tokens) return ''
  return `${tokens.base}-${tokens.quote}`.toLowerCase()
}

const pairText = (order) => pairSlugFromOrder(order)

const orderMatchesPairTokens = (order, tokens) => {
  if (!tokens) return false
  const rowTokens = extractPairTokens(order)
  if (!rowTokens) return false
  const direct = rowTokens.base === tokens.base.toUpperCase() && rowTokens.quote === tokens.quote.toUpperCase()
  const reverse = rowTokens.base === tokens.quote.toUpperCase() && rowTokens.quote === tokens.base.toUpperCase()
  return direct || reverse
}

const parsePairFilterTokens = (value) => {
  if (!value) return null
  const normalized = String(value).trim().toLowerCase().replace(/\s+/g, '')
  if (!normalized) return null
  const separator = normalized.includes('->')
    ? '->'
    : normalized.includes('/')
      ? '/'
      : normalized.includes('-')
        ? '-'
        : null
  if (!separator) return null
  const parts = normalized.split(separator).filter(Boolean)
  if (parts.length !== 2) return null
  const [base, quote] = parts
  if (!base || !quote) return null
  return { base, quote }
}

const enrichOrderRow = (row) => {
  const tokens = extractPairTokens(row)
  if (!tokens) return row
  return {
    ...row,
    asset_in: row.asset_in || tokens.base,
    asset_out: row.asset_out || tokens.quote,
    pair_slug: row.pair_slug || `${tokens.base}-${tokens.quote}`,
    pair_key: row.pair_key || `${tokens.base}->${tokens.quote}`,
  }
}

const sortOrders = (rows, sortSpec) => {
  const direction = sortSpec.direction === 'asc' ? 1 : -1
  const field = sortSpec.field

  const valueOf = (row) => {
    switch (field) {
      case 'pair':
        return pairText(row)
      case 'order':
      case 'order_id':
        return row.order_id
      case 'time':
      case 'created_at':
        return new Date(row.created_at).getTime()
      case 'venue':
        return (row.venue || '').toLowerCase()
      case 'exec':
      case 'exec_out':
        return toNumber(row.exec_out) ?? Number.NEGATIVE_INFINITY
      case 'unfilled':
        return toNumber(row.unfilled) ?? Number.NEGATIVE_INFINITY
      case 'miss':
      case 'miss_pct':
        return toNumber(row.miss_pct) ?? Number.NEGATIVE_INFINITY
      case 'solver':
      case 'solver_fee_pct':
        return toNumber(row.solver_fee_pct) ?? Number.NEGATIVE_INFINITY
      case 'latency':
      case 'latency_ms':
        return toNumber(row.latency_ms) ?? Number.NEGATIVE_INFINITY
      default:
        return new Date(row.created_at).getTime()
    }
  }

  const sorted = [...rows]
  sorted.sort((a, b) => {
    const av = valueOf(a)
    const bv = valueOf(b)
    if (av < bv) return -1 * direction
    if (av > bv) return 1 * direction
    return 0
  })
  return sorted
}

const buildOrdersPayload = (url) => {
  const start = url.searchParams.get('start')
  const end = url.searchParams.get('end')
  const pairFilter = (url.searchParams.get('pair') || '').toLowerCase().trim()
  const pairSlug = (url.searchParams.get('pair_slug') || '').toLowerCase().trim()
  const venue = (url.searchParams.get('venue') || '').toLowerCase().trim()
  const minMiss = toNumber(url.searchParams.get('min_miss'))
  const maxLatency = toNumber(url.searchParams.get('max_latency'))
  const page = Math.max(1, Number(url.searchParams.get('page') || 1))
  const pageSize = Math.max(1, Number(url.searchParams.get('page_size') || 50))
  const sortSpec = parseSortSpec(url.searchParams.get('sort'))

  const startTs = start ? new Date(start).getTime() : null
  const endTs = end ? new Date(end).getTime() : null

  const allRows = cloneMock(MOCK_DATA.root_orders).map(enrichOrderRow)
  let rows = allRows

  if (Number.isFinite(startTs)) {
    rows = rows.filter((row) => new Date(row.created_at).getTime() >= startTs)
  }
  if (Number.isFinite(endTs)) {
    rows = rows.filter((row) => new Date(row.created_at).getTime() < endTs)
  }

  // Demo guardrail: if an out-of-range date filter produces no rows, fall back to full snapshot.
  // This keeps interview mode populated even when local/browser date filters drift.
  const hadDateFilter = Number.isFinite(startTs) || Number.isFinite(endTs)
  const usedDateFallback = hadDateFilter && rows.length === 0
  if (usedDateFallback) {
    rows = allRows
  }

  if (pairSlug) {
    const tokens = parsePairFilterTokens(pairSlug)
    rows = rows.filter((row) => {
      if (tokens) {
        return orderMatchesPairTokens(row, tokens)
      }
      return pairSlugFromOrder(row) === pairSlug
    })
  } else if (pairFilter) {
    const tokens = parsePairFilterTokens(pairFilter)
    rows = rows.filter((row) => {
      const slug = pairSlugFromOrder(row)
      const label = pairText(row)
      if (tokens) {
        if (orderMatchesPairTokens(row, tokens)) return true
      }
      return slug.includes(pairFilter) || label.includes(pairFilter)
    })
  }

  if (venue) {
    rows = rows.filter((row) => (row.venue || '').toLowerCase().includes(venue))
  }

  if (minMiss !== null) {
    rows = rows.filter((row) => {
      const miss = toNumber(row.miss_pct)
      return miss !== null && Math.abs(miss) >= minMiss
    })
  }

  if (maxLatency !== null) {
    rows = rows.filter((row) => {
      const latency = toNumber(row.latency_ms)
      return latency !== null && latency <= maxLatency
    })
  }

  rows = sortOrders(rows, sortSpec)

  const totalItems = rows.length
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize))
  const safePage = Math.min(page, totalPages)
  const offset = (safePage - 1) * pageSize
  const pagedRows = rows.slice(offset, offset + pageSize)

  return {
    orders: pagedRows,
    pagination: {
      page: safePage,
      page_size: pageSize,
      total_pages: totalPages,
      total_items: totalItems,
      has_next: safePage < totalPages,
    },
    meta: {
      mock_info: {
        enabled: true,
        date_fallback_applied: usedDateFallback,
      },
    },
  }
}

const venueIdByName = {
  BINANCE: 5,
  BYBIT: 6,
  GATE: 7,
  MEXC: 8,
}

const ROOT_ORDERS_INDEX = new Map(
  (Array.isArray(MOCK_DATA.root_orders) ? MOCK_DATA.root_orders : []).map((row) => [
    String(row.order_id),
    row,
  ])
)

const SYNTH_DETAIL_CACHE = new Map()
const SYNTH_HOP_INDEX = new Map()

const splitRouteTokens = (order) => {
  const routeRaw = String(order?.route || '').trim()
  const pairRaw = String(order?.pair || '').trim()
  const raw = routeRaw || pairRaw
  const separators = ['→', '->', '/', '-']

  for (const separator of separators) {
    if (!raw.includes(separator)) continue
    const tokens = raw
      .split(separator)
      .map((token) => token.trim())
      .filter(Boolean)
    if (tokens.length >= 2) return tokens
  }

  if (order?.asset_in && order?.asset_out) {
    return [String(order.asset_in), String(order.asset_out)]
  }
  return ['ASSET_IN', 'ASSET_OUT']
}

const plusSecondsIso = (isoValue, secondsDelta) => {
  if (!isoValue) return null
  const date = new Date(isoValue)
  if (Number.isNaN(date.getTime())) return null
  return new Date(date.getTime() + secondsDelta * 1000).toISOString()
}

const inferRootIdFromSyntheticHopId = (hopId) => {
  const numeric = Number(hopId)
  if (!Number.isFinite(numeric) || numeric < 100) return null
  return String(Math.floor(numeric / 100))
}

const venueForHop = (rootVenue, idx) => {
  const fallbacks = ['BINANCE', 'BYBIT', 'GATE', 'MEXC']
  const ordered = [rootVenue, ...fallbacks].filter(
    (value, index, arr) => value && arr.indexOf(value) === index
  )
  return ordered[idx % ordered.length] || 'BINANCE'
}

const buildSyntheticMatchesForHop = (hop, rootOrder, hopIndex) => {
  const hopId = Number(hop?.order_id) || 0
  const matchCount = 1 + ((hopId + hopIndex) % 3)
  const outAmount = Math.max(toNumber(hop?.exec_out) || 0, 0)
  const rootExecOut = Math.max(toNumber(rootOrder?.exec_out) || 0, 0)
  const rootExecUsd = Math.max(toNumber(rootOrder?.exec_out_usd) || 0, 0)
  const basePrice =
    rootExecOut > 0 && rootExecUsd > 0 ? rootExecUsd / rootExecOut : Math.max(toNumber(hop?.raw_est) || 1, 1)
  const hopFeeUsd = Math.max(toNumber(hop?.network_fee_usd) || 0, 0)

  return Array.from({ length: matchCount }, (_, index) => {
    const matchNo = index + 1
    const weightBase = 1 + index * 0.08
    const totalWeight = Array.from({ length: matchCount }, (_, i) => 1 + i * 0.08).reduce(
      (sum, value) => sum + value,
      0
    )
    const fillAmount = outAmount > 0 ? (outAmount * weightBase) / totalWeight : 0
    const priceFactor = 1 + (index - (matchCount - 1) / 2) * 0.0006
    const filledPrice = basePrice * priceFactor
    const venue = venueForHop(hop?.venue || rootOrder?.venue, hopIndex + index)
    const matchTime = plusSecondsIso(hop?.created_at || rootOrder?.created_at, index * 5)

    return {
      id: `${hopId}-${matchNo}`,
      hop_id: hopId,
      created_at: matchTime || hop?.created_at || rootOrder?.created_at || null,
      venue,
      venue_id: venueIdByName[venue] ?? rootOrder?.venue_id ?? null,
      filled_price: roundTo(filledPrice, 8),
      filled_amount: roundTo(fillAmount, 8),
      filled_value_usd: roundTo(fillAmount * filledPrice, 6),
      network_fee_usd: roundTo(hopFeeUsd / matchCount, 6),
      tx_hash:
        rootOrder?.tx_hash && String(rootOrder.tx_hash).trim()
          ? `${rootOrder.tx_hash}-${hopId}-${matchNo}`
          : `mock-${hopId}-${matchNo}`,
      external_order_id: `${hopId}-ext-${matchNo}`,
    }
  })
}

const buildSyntheticHops = (rootOrder) => {
  const rootId = Number(rootOrder?.order_id)
  if (!Number.isFinite(rootId)) return []

  const routeTokens = splitRouteTokens(rootOrder)
  const routeHops = Math.max(routeTokens.length - 1, 1)
  const explicitHops = Math.max(1, Math.round(toNumber(rootOrder?.hops_count) || 1))
  const hopsCount = Math.max(explicitHops, routeHops)
  const tokens = [...routeTokens]
  while (tokens.length < hopsCount + 1) {
    tokens.push(tokens[tokens.length - 1] || String(rootOrder?.asset_out || 'USDC'))
  }

  const rootExecOut = Math.max(toNumber(rootOrder?.exec_out) || 0, 0)
  const rootRawEst = Math.max(toNumber(rootOrder?.raw_est) || rootExecOut, rootExecOut, 0)
  const rootUnfilled = Math.max(toNumber(rootOrder?.unfilled) || 0, 0)
  const rootFeeUsd = Math.max(toNumber(rootOrder?.network_fee_usd) || 0, 0)
  const rootMiss = toNumber(rootOrder?.miss_pct) || 0
  const rootLatency = Math.max(toNumber(rootOrder?.latency_ms) || 320, 80)
  const weightBase = Array.from({ length: hopsCount }, (_, i) => 1 + i * 0.04)
  const weightSum = weightBase.reduce((sum, value) => sum + value, 0)

  return Array.from({ length: hopsCount }, (_, idx) => {
    const hopNo = idx + 1
    const share = weightBase[idx] / weightSum
    const hopExecOut = rootExecOut * share
    const hopRawEst = rootRawEst * share
    const hopUnfilled = rootUnfilled * share
    const hopEstAdj = Math.max(hopRawEst - hopUnfilled, 0)
    const hopMiss = clamp(rootMiss * (0.92 + idx * 0.06), -0.2, 0.2)
    const venue = venueForHop(rootOrder?.venue, idx)
    const latencyMs = Math.round(rootLatency * (0.72 + idx * 0.18))
    const createdAt = plusSecondsIso(rootOrder?.created_at, idx * 40)
    const closedAt = plusSecondsIso(createdAt || rootOrder?.created_at, Math.max(1, latencyMs / 1000))
    const hopId = rootId * 100 + hopNo

    return {
      order_id: hopId,
      status: rootOrder?.status ?? 6,
      asset_in: tokens[idx] || rootOrder?.asset_in || 'ASSET_IN',
      asset_out: tokens[idx + 1] || rootOrder?.asset_out || 'ASSET_OUT',
      pair: `${tokens[idx] || rootOrder?.asset_in || 'ASSET_IN'}-${tokens[idx + 1] || rootOrder?.asset_out || 'ASSET_OUT'}`,
      created_at: createdAt || rootOrder?.created_at || null,
      updated_at: closedAt || rootOrder?.updated_at || rootOrder?.created_at || null,
      closed_at: closedAt || rootOrder?.updated_at || rootOrder?.created_at || null,
      exec_out: roundTo(hopExecOut, 8),
      raw_est: roundTo(hopRawEst, 8),
      gross_est_out: roundTo(hopRawEst, 8),
      target_est: roundTo(hopEstAdj, 8),
      gap: roundTo(hopEstAdj - hopExecOut, 10),
      miss_pct: roundTo(hopMiss, 8),
      side_id: rootOrder?.side_id ?? 1,
      side: rootOrder?.side ?? (Number(rootOrder?.side_id) === 2 ? 'BID' : 'ASK'),
      route: `${tokens[idx] || rootOrder?.asset_in || 'ASSET_IN'}→${tokens[idx + 1] || rootOrder?.asset_out || 'ASSET_OUT'}`,
      unfilled: roundTo(hopUnfilled, 8),
      fee: roundTo(rootFeeUsd * share, 8),
      fee_usd: roundTo(rootFeeUsd * share, 8),
      network_fee_usd: roundTo(rootFeeUsd * share, 8),
      latency_ms: latencyMs,
      venue,
      venue_id: venueIdByName[venue] ?? rootOrder?.venue_id ?? null,
      net_profit_usd: roundTo((toNumber(rootOrder?.net_profit_usd) || 0) * share, 8),
      solver_fee_pct: rootOrder?.solver_fee_pct ?? null,
      solver_fee_out: roundTo((toNumber(rootOrder?.solver_fee_out) || 0) * share, 8),
      tx_hash: rootOrder?.tx_hash ?? null,
    }
  })
}

const buildSyntheticDetailFromRoot = (rootOrder) => {
  const rootId = String(rootOrder.order_id)
  const hops = buildSyntheticHops(rootOrder)
  const routeTokens = splitRouteTokens(rootOrder)
  const routeString =
    routeTokens.length > 1
      ? routeTokens.join('→')
      : String(rootOrder?.route || rootOrder?.pair || '')
          .replace(/->/g, '→')
          .replace(/-/g, '→')

  const hopsWithMatches = hops.map((hop, idx) => {
    const matches = buildSyntheticMatchesForHop(hop, rootOrder, idx)
    return {
      ...hop,
      matches,
    }
  })

  const hopMatches = hopsWithMatches.map((hop) => ({
    order_id: hop.order_id,
    matches: cloneMock(hop.matches || []),
  }))

  const detailPayload = {
    order: {
      id: rootOrder.order_id,
      pair: rootOrder.pair || `${rootOrder.asset_in || 'ASSET_IN'}-${rootOrder.asset_out || 'ASSET_OUT'}`,
      status: rootOrder.status ?? 6,
      created_at: rootOrder.created_at ?? null,
      updated_at: rootOrder.updated_at ?? rootOrder.created_at ?? null,
      closed_at: rootOrder.updated_at ?? rootOrder.created_at ?? null,
      exec_out: rootOrder.exec_out ?? null,
      exec_fact: rootOrder.exec_out ?? null,
      exec_out_usd: rootOrder.exec_out_usd ?? null,
      exec_fact_usd: rootOrder.exec_out_usd ?? null,
      user_net_promise: rootOrder.target_est ?? rootOrder.raw_est ?? null,
      miss_pct: rootOrder.miss_pct ?? null,
      net_profit_usd: rootOrder.net_profit_usd ?? null,
      network_fee_usd: rootOrder.network_fee_usd ?? null,
      route: routeString || rootOrder.route || rootOrder.pair || null,
      solver_fee_pct: rootOrder.solver_fee_pct ?? null,
      solver_fee_out: rootOrder.solver_fee_out ?? null,
      gross_est_out: rootOrder.gross_est_out ?? rootOrder.raw_est ?? null,
      side_id: rootOrder.side_id ?? null,
      side: rootOrder.side ?? null,
    },
    matches: hopMatches.flatMap((entry) => cloneMock(entry.matches || [])),
    tree: {
      hops: cloneMock(hops),
      hop_matches: cloneMock(hopMatches),
    },
    details_v2: {
      intent: {
        quote_id: rootOrder.quote_id ?? null,
        created_at: rootOrder.created_at ?? null,
        updated_at: rootOrder.updated_at ?? rootOrder.created_at ?? null,
      },
      route: {
        string: routeString || rootOrder.route || rootOrder.pair || null,
        legs: hops.map((hop) => ({
          hop_id: hop.order_id,
          from: hop.asset_in || null,
          to: hop.asset_out || null,
          side: hop.side || null,
          est_out: hop.raw_est ?? null,
          spend: hop.raw_est ?? null,
          unfilled: hop.unfilled ?? null,
        })),
      },
      hops: cloneMock(hopsWithMatches),
      orders_data: [],
      quote_log_data: null,
    },
  }

  SYNTH_DETAIL_CACHE.set(rootId, detailPayload)
  hopsWithMatches.forEach((hop) => {
    SYNTH_HOP_INDEX.set(String(hop.order_id), {
      root_id: rootId,
      hop: cloneMock(hop),
      matches: cloneMock(hop.matches || []),
    })
  })

  return detailPayload
}

const ensureSyntheticDetailForRoot = (rootId) => {
  const id = String(rootId)
  if (SYNTH_DETAIL_CACHE.has(id)) return SYNTH_DETAIL_CACHE.get(id)
  const rootOrder = ROOT_ORDERS_INDEX.get(id)
  if (!rootOrder) return null
  return buildSyntheticDetailFromRoot(rootOrder)
}

const buildHopMatchesIndex = () => {
  const index = new Map()

  Object.values(MOCK_DATA.order_details).forEach((detail) => {
    const entries = detail?.tree?.hop_matches || []
    entries.forEach((entry) => {
      if (!entry?.order_id) return
      index.set(String(entry.order_id), cloneMock(entry.matches || []))
    })
  })

  return index
}

const HOP_MATCHES_INDEX = buildHopMatchesIndex()

const buildFallbackHopDetailFromFixture = (hopId) => {
  const matches = HOP_MATCHES_INDEX.get(String(hopId))
  if (!matches) return null

  let hopRecord = null
  Object.values(MOCK_DATA.order_details).forEach((detail) => {
    const hop = detail?.tree?.hops?.find((item) => String(item.order_id) === String(hopId))
    if (hop) {
      hopRecord = hop
    }
  })

  if (!hopRecord) return null

  return {
    order: {
      id: hopRecord.order_id,
      pair: hopRecord.pair,
      status: hopRecord.status,
      created_at: hopRecord.created_at,
      updated_at: hopRecord.updated_at,
      closed_at: hopRecord.closed_at,
      exec_out: hopRecord.exec_out,
      exec_fact: hopRecord.exec_out,
      exec_out_usd: hopRecord.raw_est,
      exec_fact_usd: hopRecord.raw_est,
      user_net_promise: hopRecord.raw_est,
      miss_pct: hopRecord.miss_pct,
      net_profit_usd: null,
      network_fee_usd: hopRecord.network_fee_usd,
      route: hopRecord.pair,
      solver_fee_pct: null,
      solver_fee_out: null,
      gross_est_out: hopRecord.raw_est,
      side_id: hopRecord.side_id,
      side: hopRecord.side,
    },
    matches,
    tree: {
      hops: [cloneMock(hopRecord)],
      hop_matches: [
        {
          order_id: hopRecord.order_id,
          matches,
        },
      ],
    },
    details_v2: {
      intent: null,
      route: {
        string: hopRecord.pair,
        legs: [
          {
            hop_id: hopRecord.order_id,
            from: hopRecord.pair.split('-')[0] || null,
            to: hopRecord.pair.split('-')[1] || null,
            side: hopRecord.side,
            est_out: hopRecord.raw_est,
            spend: null,
            unfilled: hopRecord.unfilled,
          },
        ],
      },
      hops: [
        {
          ...cloneMock(hopRecord),
          matches,
        },
      ],
      orders_data: [],
      quote_log_data: null,
    },
  }
}

const buildOrderDetailPayload = (orderId) => {
  const id = String(orderId)
  const detail = MOCK_DATA.order_details[id]
  if (detail) {
    return cloneMock(detail)
  }

  const syntheticRoot = ensureSyntheticDetailForRoot(id)
  if (syntheticRoot) {
    return cloneMock(syntheticRoot)
  }

  const inferredRootId = inferRootIdFromSyntheticHopId(id)
  if (inferredRootId) {
    ensureSyntheticDetailForRoot(inferredRootId)
  }

  const syntheticHop = SYNTH_HOP_INDEX.get(id)
  if (syntheticHop?.hop) {
    const hopRecord = syntheticHop.hop
    const matches = cloneMock(syntheticHop.matches || [])
    return {
      order: {
        id: hopRecord.order_id,
        pair: hopRecord.pair,
        status: hopRecord.status,
        created_at: hopRecord.created_at,
        updated_at: hopRecord.updated_at,
        closed_at: hopRecord.closed_at,
        exec_out: hopRecord.exec_out,
        exec_fact: hopRecord.exec_out,
        exec_out_usd: hopRecord.raw_est,
        exec_fact_usd: hopRecord.raw_est,
        user_net_promise: hopRecord.raw_est,
        miss_pct: hopRecord.miss_pct,
        net_profit_usd: hopRecord.net_profit_usd ?? null,
        network_fee_usd: hopRecord.network_fee_usd,
        route: hopRecord.pair,
        solver_fee_pct: hopRecord.solver_fee_pct ?? null,
        solver_fee_out: hopRecord.solver_fee_out ?? null,
        gross_est_out: hopRecord.raw_est,
        side_id: hopRecord.side_id,
        side: hopRecord.side,
      },
      matches,
      tree: {
        hops: [cloneMock(hopRecord)],
        hop_matches: [
          {
            order_id: hopRecord.order_id,
            matches,
          },
        ],
      },
      details_v2: {
        intent: null,
        route: {
          string: hopRecord.pair,
          legs: [
            {
              hop_id: hopRecord.order_id,
              from: hopRecord.pair.split('-')[0] || null,
              to: hopRecord.pair.split('-')[1] || null,
              side: hopRecord.side,
              est_out: hopRecord.raw_est,
              spend: hopRecord.raw_est,
              unfilled: hopRecord.unfilled,
            },
          ],
        },
        hops: [
          {
            ...cloneMock(hopRecord),
            matches,
          },
        ],
        orders_data: [],
        quote_log_data: null,
      },
    }
  }

  return buildFallbackHopDetailFromFixture(orderId)
}

const buildOrderHopsPayload = (rootId) => {
  const detail = MOCK_DATA.order_details[String(rootId)]
  if (detail) {
    return {
      orders: cloneMock(detail?.tree?.hops || []),
    }
  }
  const synthetic = ensureSyntheticDetailForRoot(rootId)
  if (!synthetic) return null
  return {
    orders: cloneMock(synthetic?.tree?.hops || []),
  }
}

const buildOrderMatchesPayload = (orderId) => {
  const id = String(orderId)
  const fixtureMatches = HOP_MATCHES_INDEX.get(id)
  if (fixtureMatches) {
    return {
      matches: cloneMock(fixtureMatches),
    }
  }

  const inferredRootId = inferRootIdFromSyntheticHopId(id)
  if (inferredRootId) {
    ensureSyntheticDetailForRoot(inferredRootId)
  }

  const syntheticHop = SYNTH_HOP_INDEX.get(id)
  return {
    matches: cloneMock(syntheticHop?.matches || []),
  }
}

const bySort = (rows, sortBy, sortDir) => {
  const direction = sortDir === 'asc' ? 1 : -1
  const sorted = [...rows]
  const key = (sortBy || 'time').toLowerCase()
  sorted.sort((a, b) => {
    const valueA =
      key === 'time'
        ? new Date(a.created_at).getTime()
        : key === 'volume'
          ? toNumber(a.tx_volume_usd) ?? 0
          : toNumber(a.gap_percent) ?? 0
    const valueB =
      key === 'time'
        ? new Date(b.created_at).getTime()
        : key === 'volume'
          ? toNumber(b.tx_volume_usd) ?? 0
          : toNumber(b.gap_percent) ?? 0
    if (valueA < valueB) return -1 * direction
    if (valueA > valueB) return 1 * direction
    return 0
  })
  return sorted
}

const buildLostDealsPayload = (url) => {
  const start = url.searchParams.get('period_start')
  const end = url.searchParams.get('period_end')
  const limit = Math.max(1, Number(url.searchParams.get('limit') || 200))
  const offset = Math.max(0, Number(url.searchParams.get('offset') || 0))
  const assetIn = (url.searchParams.get('asset_in') || '').toUpperCase()
  const assetOut = (url.searchParams.get('asset_out') || '').toUpperCase()
  const mode = (url.searchParams.get('mode') || 'standard').toLowerCase()
  const sortBy = (url.searchParams.get('sort_by') || 'time').toLowerCase()
  const sortDir = (url.searchParams.get('sort_dir') || 'desc').toLowerCase()

  const startTs = start ? new Date(start).getTime() : null
  const endTs = end ? new Date(end).getTime() : null

  let rows = cloneMock(MOCK_DATA.lost_deals)

  if (Number.isFinite(startTs)) {
    rows = rows.filter((row) => new Date(row.created_at).getTime() >= startTs)
  }
  if (Number.isFinite(endTs)) {
    rows = rows.filter((row) => new Date(row.created_at).getTime() < endTs)
  }

  if (assetIn && assetOut) {
    rows = rows.filter(
      (row) => row.asset_in.toUpperCase() === assetIn && row.asset_out.toUpperCase() === assetOut
    )
  }

  if (mode === 'anomaly') {
    rows = rows.filter(
      (row) => Math.abs(toNumber(row.gap_percent) || 0) > GAP_ANOMALY_THRESHOLD
    )
  }

  rows = bySort(rows, sortBy, sortDir)

  const totalItems = rows.length
  const pagedRows = rows.slice(offset, offset + limit)
  const page = Math.floor(offset / limit) + 1
  const totalPages = Math.max(1, Math.ceil(totalItems / limit))

  const totalLostVolume = rows.reduce((sum, row) => sum + (toNumber(row.tx_volume_usd) || 0), 0)
  const winnableVolume = rows
    .filter((row) => (toNumber(row.required_fee) || 0) > 0)
    .reduce((sum, row) => sum + (toNumber(row.tx_volume_usd) || 0), 0)

  const anomalies = rows.filter(
    (row) => Math.abs(toNumber(row.gap_percent) || 0) > GAP_ANOMALY_THRESHOLD
  )
  const anomaliesVolume = anomalies.reduce(
    (sum, row) => sum + (toNumber(row.tx_volume_usd) || 0),
    0
  )

  return {
    deals: pagedRows,
    pagination: {
      page,
      page_size: limit,
      total_pages: totalPages,
      total_items: totalItems,
      has_next: offset + limit < totalItems,
    },
    summary: {
      total_lost_volume_usd: totalLostVolume,
      winnable_volume_usd: winnableVolume,
      anomalies_count: anomalies.length,
      anomalies_volume_usd: anomaliesVolume,
    },
  }
}

const buildSimulationPayload = (body) => {
  const amountUsd = toNumber(body?.amount_in_usd) || 0
  const feeBps = toNumber(body?.coinbase_fee_bps) || 0
  const book = Array.isArray(body?.coinbase_book) ? body.coinbase_book : []

  const priceTop = toNumber(book[0]?.price) || 1
  const grossAmount = amountUsd / priceTop
  const coinbaseFeeUsd = amountUsd * (feeBps / 10000)
  const coinbaseNet = grossAmount - coinbaseFeeUsd / priceTop

  const theOneFactNet = toNumber(body?.theone_fact?.net_amount)
  const theOneNet = theOneFactNet !== null ? theOneFactNet : grossAmount * 1.002
  const theOneFeeUsd = Math.max(0, amountUsd * 0.0005)

  const savingsUsd = (theOneNet - coinbaseNet) * priceTop - (theOneFeeUsd - coinbaseFeeUsd)
  const alphaBps = amountUsd > 0 ? (savingsUsd / amountUsd) * 10000 : 0

  return {
    coinbase_exec: {
      net_amount: String(coinbaseNet.toFixed(6)),
      gross_amount: String(grossAmount.toFixed(6)),
      avg_price_gross: String(priceTop.toFixed(6)),
      fee_paid_usd: String(coinbaseFeeUsd.toFixed(6)),
    },
    theone_exec: {
      net_amount: String(theOneNet.toFixed(6)),
      gross_amount: String((theOneNet + theOneFeeUsd / priceTop).toFixed(6)),
      avg_price_gross: String(priceTop.toFixed(6)),
      fee_paid_usd: String(theOneFeeUsd.toFixed(6)),
    },
    savings_usd: Number(savingsUsd.toFixed(6)),
    alpha_bps: Number(alphaBps.toFixed(4)),
  }
}

const routesList = [
  '/api/v4/pairs',
  '/api/v4/venues',
  '/api/v4/venues/compare',
  '/api/v4/lost-deals',
  '/api/v4/analytics/lost-deals/deep-dive',
  '/api/v4/orders',
  '/api/v4/orders/{id}',
  '/api/v4/orders/{id}/hops',
  '/api/v4/orders/{id}/matches',
  '/api/v4/pairs/{pair}/venues',
  '/api/v4/reports/simulate-preview',
]

const handleMockRequest = async (request) => {
  const url = new URL(request.url, window.location.origin)
  const pathname = extractPathname(url.pathname).replace(/\/$/, '')
  const method = request.method.toUpperCase()

  if (pathname === '/health') {
    return jsonResponse({ status: 'ok', mode: 'mock' })
  }

  if (!pathname.startsWith('/api/v4')) {
    return null
  }

  if (method === 'GET' && pathname === '/api/v4/pairs') {
    return jsonResponse(buildPairsPayload(url))
  }

  if (method === 'GET' && pathname === '/api/v4/venues') {
    return jsonResponse(buildVenuesPayload(url, false))
  }

  if (method === 'GET' && pathname === '/api/v4/venues/compare') {
    return jsonResponse(buildVenuesPayload(url, true))
  }

  if (method === 'GET' && pathname === '/api/v4/lost-deals') {
    return jsonResponse(buildLostDealsPayload(url))
  }

  if (method === 'GET' && pathname === '/api/v4/analytics/lost-deals/deep-dive') {
    return jsonResponse(buildDeepDivePayload(url))
  }

  if (method === 'GET' && pathname === '/api/v4/orders') {
    return jsonResponse(buildOrdersPayload(url))
  }

  if (method === 'GET' && pathname === '/api/v4/orders/all') {
    return jsonResponse(buildOrdersPayload(url))
  }

  const pairVenuesMatch = pathname.match(/^\/api\/v4\/pairs\/([^/]+)\/venues$/)
  if (method === 'GET' && pairVenuesMatch) {
    return jsonResponse(buildPairVenuesPayload(pairVenuesMatch[1], url))
  }

  const orderMatchesMatch = pathname.match(/^\/api\/v4\/orders\/([^/]+)\/matches$/)
  if (method === 'GET' && orderMatchesMatch) {
    return jsonResponse(buildOrderMatchesPayload(orderMatchesMatch[1]))
  }

  const orderHopsMatch = pathname.match(/^\/api\/v4\/orders\/([^/]+)\/hops$/)
  if (method === 'GET' && orderHopsMatch) {
    const payload = buildOrderHopsPayload(orderHopsMatch[1])
    return payload ? jsonResponse(payload) : jsonResponse({ detail: 'Not found' }, 404)
  }

  const orderDetailMatch = pathname.match(/^\/api\/v4\/orders\/([^/]+)$/)
  if (method === 'GET' && orderDetailMatch) {
    const payload = buildOrderDetailPayload(orderDetailMatch[1])
    return payload ? jsonResponse(payload) : jsonResponse({ detail: 'Not found' }, 404)
  }

  const orderAliasMatch = pathname.match(/^\/api\/v4\/order\/([^/]+)$/)
  if (method === 'GET' && orderAliasMatch) {
    const payload = buildOrderDetailPayload(orderAliasMatch[1])
    return payload ? jsonResponse(payload) : jsonResponse({ detail: 'Not found' }, 404)
  }

  if (method === 'POST' && pathname === '/api/v4/reports/simulate-preview') {
    let body = {}
    try {
      body = await request.clone().json()
    } catch {
      body = {}
    }
    return jsonResponse(buildSimulationPayload(body))
  }

  if (method === 'GET' && pathname === '/api/v4/debug/routes') {
    return jsonResponse(
      routesList.map((path, index) => ({
        path,
        name: `mock_route_${index + 1}`,
        methods: ['GET'],
      }))
    )
  }

  return null
}

export const setupMockApi = () => {
  if (typeof window === 'undefined') return
  if (window.__theoneMockFetchInstalled) return

  const originalFetch = window.fetch.bind(window)

  window.fetch = async (input, init) => {
    const request = new Request(input, init)
    const response = await handleMockRequest(request)
    if (response) {
      await sleep(MOCK_DELAY_MS)
      return response
    }
    return originalFetch(input, init)
  }

  window.__theoneMockFetchInstalled = true
  window.__theoneMockSnapshot = cloneMock(MOCK_DATA.snapshot)

  // Intentionally concise console line so interviewers can see mock mode is active.
  // eslint-disable-next-line no-console
  console.info('[mock-api] enabled', window.__theoneMockSnapshot)
}

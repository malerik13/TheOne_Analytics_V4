# LOST DEALS v2 - Source of Truth

## 1) Feature Overview

### Goal
Identify profitable execution gaps versus execution risk, so we can separate theoretically attractive flow from practically winnable flow.

### Key Entities
- **Gap %**: Relative difference between winner output and our output on the same swap event.
- **Risk P90**: 90th percentile execution miss on **won** deals for our solver in the same network key.
- **Winnable Volume**: Lost-deal volume where required fee remains positive after covering the gap.

## 2) Data Logic (The Axioms)

### Network Key
Network key is strictly defined as:
- `(asset_in_chain, asset_out_chain, asset_in, asset_out)`

All deep-dive calculations are scoped to this exact key.

### Anomalies
- **Definition**: `gap_percent > 2.0`
- **Handling**:
  - Excluded from standard aggregate metrics.
  - Visible only in **Anomaly Mode**.

### Volume Buckets
Buckets are defined over `tx_volume_usd`:
- `0-1k`: `0 <= v < 1,000`
- `1k-10k`: `1,000 <= v < 10,000`
- `10k-100k`: `10,000 <= v < 100,000`
- `100k-1m`: `100,000 <= v < 1,000,000`
- `1m+`: `v >= 1,000,000`

Required display order is numeric:
1. `0-1k`
2. `1k-10k`
3. `10k-100k`
4. `100k-1m`
5. `1m+`

## 3) Metric Formulas

### Weighted Mean Gap
\[
\text{Weighted Mean Gap} = \frac{\sum (\text{Gap} \times \text{Volume})}{\sum \text{Volume}}
\]

### Risk P90
Risk is computed only from **won** deals where maker is our solver (`the1solver.near` identity by default; configurable via `OUR_SOLVER_ID`), and only for the same network key.

Benchmarking method:
- Link won swaps from `ni_tx_swap_stat` to `enriched_quote_logs` by `tx_hash`, with pair consistency (`asset_in`, `asset_out`).
- Compute miss per sample as:
\[
\text{miss} = \frac{\text{Estimate} - \text{Actual}}{\text{Estimate}}
\]
- `Risk P90` is the 90th percentile of these miss values (scaled to percent).

Strict rule:
- If no won samples exist for the exact network key, `Risk P90 = NULL` (shown as `N/A` / `—`).
- **No fallback** to generic pair-level risk.

### Venues Data Cleaning Rules
- **Outlier Filter**: Any venue execution with `ABS(miss_percent) > 50.0` (5000%) is automatically excluded from aggregate stats to prevent skewing.
- **Unit Mismatch Fix**: Execution matching logic strictly enforces `Order.To_Token == Transaction.Asset_Out` to handle multi-hop swaps correctly.

### Winnable Status
- ✅ **Safe**: `Weighted Gap > Risk P90` **and** `Potential Yield > 0.1%`
- ⚠️ **Unsafe**: `Weighted Gap < Risk P90`

## 4) Database Map

### Source (Lost Deals)
- `public.ni_tx_swap_stat` (Broker DB)
- Lost deals are rows where `maker != our_solver` and price fields are available.

### Benchmark (Risk)
- `public.enriched_quote_logs`
- Joined to won swaps via `tx_hash` with pair-key consistency (`asset_in`, `asset_out`).

### UI Behavior Contract
- **Loading** state is explicit (`Loading deep dive...`).
- **No data** for risk remains explicit (`N/A` / `—`) and is not interpreted as zero.
- **Date Defaults**: Global Period A defaults to `[Today-2, Today]` (rolling 3-day window); Period B defaults to `[Today-5, Today-3]`.
- **Network Selector**: Deep Dive networks are grouped into **Active** (`has_data=true`) and **Inactive** (`has_data=false`), and the first Active network is auto-selected when available.
- **Tooltips**: Deep Dive table headers expose formulas in UI tooltips (Weighted Gap, Risk P90, Winnable Vol).

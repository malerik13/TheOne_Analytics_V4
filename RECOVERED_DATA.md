# TheOne_Master_Knowledge_Base — Dashboard Data Architecture (Update 2026-01-06)

> Purpose: **single source of truth** for where the dashboard takes data from, how Solver orders are identified, and how joins/metrics must be computed (no guesswork).

## 1) Databases & Roles (host: 10.50.0.2)

### 1.1 `the_one_core` (read-only: `the_one_core_ro`)
**What it is:** core trading DB.  
**Use it for:** **order list**, **order timestamps**, **volumes**, **matches**, **venue attribution**.

Key tables:
- `orders` — canonical orders table (**source of truth for what orders exist**)
- `matches` — executions/fills; joins to orders by `orders.id`
- `liquidity_sources` — mapping `id -> venue name` (BINANCE, BYBIT, …)

### 1.2 `broker_intents` (read-only: `broker_intents_ro`)
**What it is:** solver/intent enrichment DB.  
**Use it for:** **Solver-only enrichment**, **execution-quality math**, **commit vs exec**, **miss depth**, etc.

Key tables:
- `enriched_quote_logs` — solver enrichment + quote/execution fields

---

## 2) Canonical IDs & Joins (CRITICAL)

### 2.1 Solver identification (100% rule)
An order is **100% Solver** iff its **group identifier** exists in:
- `broker_intents_ro.enriched_quote_logs.group_order_id`

### 2.2 Mapping: solver group id ↔ core orders
Canonical mapping:
- `the_one_core.orders.group_id` ↔ `broker_intents_ro.enriched_quote_logs.group_order_id`

⚠️ Note: in some data `orders.group_id` can be `0`. In dashboards/queries, normalize:
```sql
solver_group_id := COALESCE(NULLIF(o.group_id, 0), o.id)
```
and join that to `enriched_quote_logs.group_order_id`.

### 2.3 Matches join (do NOT join by group)
`matches` join by **order id**:
- `the_one_core.matches.sell_order_id = the_one_core.orders.id`
- `the_one_core.matches.buy_order_id  = the_one_core.orders.id`

**Never** join matches directly to `enriched_quote_logs.group_order_id`.

---

## 3) Venue attribution (from `matches`)

### 3.1 Venue id per match
Use liquidity source ids from matches:
```sql
venue_id :=
  COALESCE(
    NULLIF(m.seller_liquidity_source, 0),
    NULLIF(m.buyer_liquidity_source, 0),
    0
  )
```

Then:
```sql
LEFT JOIN the_one_core.liquidity_sources ls ON ls.id = venue_id
```

- If `venue_id = 0` ⇒ `UNDEFINED`
- If no join row ⇒ `UNKNOWN` (keep order; do not drop)

### 3.2 Primary Venue per order (avoid double-count)
Because one order can have multiple matches on different venues:
- compute `match_vol_usd` per match (prefer `filled_value_usd`, fallback `filled_amount_usd`, else 0)
- assign **ONE** `primary_venue` per order = venue with **MAX total match_vol_usd** for that order

Use this `primary_venue` for:
- Dominant Venue
- Best/Worst Venue statistics
- venue-based shares

---

## 4) Execution-quality math (from `enriched_quote_logs`)

### 4.1 `orders_data` is JSONB array (not an object)
Unnest with:
```sql
jsonb_array_elements(e.orders_data) AS leg
```
Do not use `orders_data ? 'FilledAmount'` patterns — keys are inside array elements.

### 4.2 Key quote fields (semantics)
From `enriched_quote_logs.quote_log_data`:
- `hr_est_amount_out` — raw/gross estimate
- `hr_amount_out` (aka `est_amount_out`) — **user commit** (what we guarantee/commit to)
- `hr_fee` / `fee` — internal buffer/precision (not exchange fee)

### 4.3 Compute “filled-only” commit (required)
We report deltas **only for executed part (Filled)**.

Definitions:
- `amount_in` — intent amount in (from quote/logs)
- `filled_in` — executed input amount (sum legs where `From = asset_in`: `Spend - UnfilledAmount`)
- `completion = clamp(filled_in / amount_in, 0..1)`
- `commit_out_filled = commit_out_full * completion`

### 4.4 Actual execution out (filled-only)
Compute `exec_out` only for legs that produce `asset_out`:
- if `OrderSide = ASK` use `FilledValue` (quote-out in value)
- else use `FilledAmount`

### 4.5 Miss Depth (ratio) — final contract
We use **ratio** (0.01 = 1%):
```text
delta_ratio = (exec_out - commit_out_filled) / commit_out_filled
miss_depth_ratio = max(0, -delta_ratio)     # positive-only “how far we missed”
miss_depth_p90 = p90(miss_depth_ratio)      # per pair / per venue
```

UI displays:
```text
miss_depth_p90_pct = miss_depth_p90 * 100
```

---

## 5) Status filtering (execution)
Use `status_id IN (5, 6)` for executed orders:
- `5` = PARTIALLY_FILLED
- `6` = FILLED

(Do not exclude status 5; it can be ~98% filled.)

---

## 6) No-drop rule (CEO-facing tables)
For any “Pairs/Pairs2” style table:

1) Start from `the_one_core.orders` filtered by date/status.  
2) Left-join enrichment from `enriched_quote_logs` (may be missing).  
3) Left-join matches/venues (may be missing).  
4) **Never drop orders** because enrichment or venue is missing:
   - Volume/Orders must still count.
   - Enrichment fields become `null` (“n/a” in UI).
   - Venue becomes `UNKNOWN/UNDEFINED`.

---

## 7) Practical checklist (when debugging “N/A everywhere”)

If you see missing venues or null metrics:
- Confirm solver mapping uses `COALESCE(NULLIF(orders.group_id,0), orders.id)` ↔ `enriched_quote_logs.group_order_id`
- Confirm matches join uses `orders.id` ↔ `sell_order_id/buy_order_id`
- Confirm venue_id uses `COALESCE(NULLIF(seller_liq,0), NULLIF(buyer_liq,0), 0)` (no liquidity_type filter)
- Confirm primary venue is per order by max USD volume (avoid double counting)
- Confirm miss depth is ratio and UI multiplies by 100 (and flags `>1`)

---

# Developer Journal

## Multi-Agent Sync Protocol
We are using a `DEV_JOURNAL.md` to synchronize state between Antigravity (Google DeepMind) and Codex (ChatGPT 5.2).

### Protocol
1.  **Read First**: Before starting a task, check the latest entry in this journal.
2.  **Log Changes**: After completing a task, append a new entry with the standard format.
3.  **Conflict Resolution**: If the journal shows work in progress by another agent, pause and ask the user for clarification.

---

## 2026-02-12 [Codex] [Pair Drilldown Snapshot Reliability]
**Goal**: Make Orders and Pair drill-down fully reliable in mock mode without live backend dependencies.
- **Changes**:
    - `client/src/mock/mockApi.js`: Added canonical pair parsing (`pair_slug` synthesis from `asset_in/asset_out/pair`) so `/api/v4/orders?pair_slug=...` works even when source rows do not have `pair_slug`.
    - `client/src/mock/mockApi.js`: Updated pair filtering to match both directions (`A-B` and `B-A`) for robust drill-down and manual filters.
    - `client/src/mock/mockApi.js`: Added `buildPairVenuesFromOrders` fallback so `/api/v4/pairs/{pair}/venues` returns venue snapshot data from `root_orders` when fixture/synthetic pair rows are missing.
    - `client/src/pages/PairDetailsPage.jsx`: Default range now reads mock snapshot window (with 30d fallback) instead of hardcoded 3 days.
    - `client/src/pages/Orders.jsx`: Added one-time auto-reset fallback when first load is empty (typically from browser autofilled filters), plus manual reset flow retained.
- **Status**: Implemented.

## 2026-02-12 [Codex] [Orders Empty Guardrail]
**Goal**: Prevent empty Orders table in mock interview mode when date filters drift out of snapshot window.
- **Changes**:
    - `client/src/mock/mockApi.js`: Added date-filter fallback in `buildOrdersPayload` to return full snapshot rows when date slicing yields zero results; exposed `mock_info.date_fallback_applied`.
- **Status**: Implemented.

## 2026-02-12 [Codex] [Interview Demo Corrections]
**Goal**: Fix ordering/documentation consistency and stabilize mock-first behavior on localhost.
- **Changes**:
    - `client/src/pages/UpdatesPage.jsx`: Enforced timeline order `newest -> oldest` with deterministic date sort.
    - `client/src/pages/AboutPage.jsx`: Expanded Metric Formulas section to map formulas to explicit fields, including `fee_room_*`, `miss_w_mean`, and deep-dive `avg_risk_p90`.
    - `client/src/pages/Orders.jsx` + `client/src/pages/analytics/LostDealsTab.jsx`: Default period now reads mock snapshot range to avoid empty tables when demo date drifts; Orders keeps default newest-first sorting.
    - `client/src/main.jsx`: Enabled mock API by default (`VITE_USE_MOCK_API !== '0'`) for stable interview demo on `localhost:5173`.
    - `client/src/pages/OverviewPage.jsx`: Fixed compare KPI aggregation (no double counting of A+B) and auto-swap date ranges on compare enable so `Period A` is older and `Period B` is newer.
- **Status**: Implemented.

## 2026-02-12 [Codex] [Real-Derived Mock Expansion + Demo Docs Tabs]
**Goal**: Prepare interview-safe demo with large realistic mocked datasets, clear documentation tabs, and stable mock drill-down behavior.
- **Changes**:
    - `scripts/generate_real_mock_data.py`: Increased export caps to `MAX_ORDERS=5000`, `MAX_LOST_DEALS=12000`.
    - `client/src/mock/data/realMockData.json`: Re-generated from real DB-derived analytics snapshot for last 30 days (`~8.0M` volume, `~4.8k` orders, `12000` lost deals).
    - `client/src/mock/mockApi.js`: Added synthetic detail/hops/matches fallback generated from `root_orders` when `order_details` is empty; normalized anomaly threshold usage to `1%` for lost deals mode and summary.
    - `client/src/pages/Orders.jsx`: Expanded default period to 30 days and split Date/Time columns in the main table.
    - `client/src/pages/analytics/LostDealsTab.jsx`: Expanded default period to 30 days, added explicit Date/Time columns, and updated anomaly card label to `>1%`.
    - `client/src/pages/AboutPage.jsx`: Added new About tab explaining each dashboard section, key formulas, and mock-data pipeline.
    - `scripts/build_dev_journal_timeline.py` + `client/src/content/devJournalTimeline.json`: Added DEV_JOURNAL parser and generated timeline JSON.
    - `client/src/pages/UpdatesPage.jsx`: Added readable timeline UI based on `DEV_JOURNAL.md` data.
    - `client/src/components/DashboardLayout.jsx` + `client/src/App.jsx`: Added navigation and routes for `About` and `Updates`.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Pairs Dominant Venue]
**Goal**: Add dominant venue + share on pairs grid without N+1 calls.
- **Changes**:
    - `server/services/analytics.py`: Added core SQL for match-volume dominance per pair and mapped venue + share into pair rows.
    - `server/schemas.py`: Added dominant venue fields and share to pair metrics + delta.
    - `server/main.py`: Added compare delta for dominant_venue_share.
    - `client/src/components/PairsGrid.jsx`: Added Dom Venue and Share columns + CSV export fields.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Dominant Venue Meta Contract]
**Goal**: Document dominant venue + share semantics in /api/v4/pairs meta.
- **Changes**:
    - `server/main.py`: Added dominant_venue_definition and dominant_venue_share_definition to meta.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Venue Miss Allocation v1]
**Goal**: Allocate order-level miss to venues proportionally by match USD volume.
- **Changes**:
    - `server/services/analytics.py`: Added USD-proportional miss allocation in `get_pair_venues` (miss_w_mean/miss_p90/neg_rate).
- **Caveat**: Uses implied USD price from match volume per solver order; values are approximate.
- **Status**: Implemented.

## 2026-01-15 [Codex] [By Venue Orders Semantics]
**Goal**: Align By Venue "Orders" count with solver orders used for miss metrics.
- **Changes**:
    - `server/services/analytics.py`: Use solver-order count when miss allocation exists; fallback to core order count otherwise.
    - `client/src/pages/PairDetailsPage.jsx`: Added tooltip clarifying solver-order semantics.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Orders Semantics Consistency]
**Goal**: Ensure “Orders” consistently means solver orders (group_order_id) across the dashboard.
- **Changes**:
    - `server/services/analytics.py`: Set By Venue total_orders to solver-order count (core_orders kept for diagnostics).
    - `client/src/components/PairsGrid.jsx`: Clarified Orders tooltip as solver-order count.
    - `client/src/pages/PairDetailsPage.jsx`: Updated Orders tooltip to solver-order wording.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Pairs Orders Solver-Only]
**Goal**: Ensure /api/v4/pairs total_orders strictly counts solver orders (group_order_id).
- **Changes**:
    - `server/services/analytics.py`: total_orders now uses COUNT(DISTINCT group_order_id) in pair metrics.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Overview Venues Orders Solver-Only]
**Goal**: Ensure /api/v4/venues total_orders counts solver orders (group_order_id) only.
- **Changes**:
    - `server/services/analytics.py`: Venues summary uses solver-order mapping from enriched_quote_logs for total_orders.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Overview Venues Solver-Only Metrics]
**Goal**: Ensure /api/v4/venues volume/matches/latency are solver-only.
- **Changes**:
    - `server/services/analytics.py`: Filtered venue stats to matches linked to solver core orders only.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Venues Executed Matches Only]
**Goal**: Count executed matches only (status 5/6) in venue metrics.
- **Changes**:
    - `server/services/analytics.py`: Filtered venue match queries to status IN (5, 6) for /venues and /pairs/{pair}/venues.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Solver-Only Executed Matches]
**Goal**: Apply solver-only + executed-only matches (5/6) to venues and dominant venue.
- **Changes**:
    - `server/services/analytics.py`: Added status IN (5, 6) to dominant venue match aggregation.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Venues Semantics Meta]
**Goal**: Document solver-only + executed-only venue semantics in API meta.
- **Changes**:
    - `server/main.py`: Added venues_definition to /api/v4/venues and /api/v4/venues/compare meta.
    - `server/schemas.py`: Added optional meta to VenuesResponse.
- **Smoke**:
    - `curl "http://localhost:8002/api/v4/venues?period_start=2026-01-10T00:00:00.000Z&period_end=2026-01-13T00:00:00.000Z&limit=20"`
    - Expect: no DEX rows if they only had FAILED matches; match_count/volume_usd reflect executed matches only.
- **Status**: Implemented.
- Bug status: Fixed.

## 2026-01-15 [Codex] [Venues Summary Overview]
**Goal**: Add venues summary endpoints and Overview table with compare latency delta.
- **Changes**:
    - `server/services/analytics.py`: Added core-only venues summary/compare aggregation for match volume and latency.
    - `server/main.py`: Added `/api/v4/venues` and `/api/v4/venues/compare` endpoints with baseline/latency meta.
    - `server/schemas.py`: Added venues summary/compare response models.
    - `client/src/pages/OverviewPage.jsx`: Added Venues Summary table with sorting and latency delta in compare mode.
- **Smoke**:
    - `/api/v4/venues?period_start=2026-01-10T00:00:00.000Z&period_end=2026-01-13T00:00:00.000Z` -> 200 JSON.
    - Compare mode renders P90 latency delta line (Period B - Period A).
- **Status**: Implemented.

## 2026-01-15 [Codex] [Venues Guardrails]
**Goal**: Add top-N limiting, safe volume share, and latency cap for wide ranges.
- **Changes**:
    - `server/main.py`: Added `limit` query param (clamped 1..100) for venues endpoints.
    - `server/services/analytics.py`: Added MAX_ORDER_IDS guardrail for latency, and applied top-N slicing after volume_share calc.
    - `client/src/pages/OverviewPage.jsx` + `client/src/pages/PairDetailsPage.jsx`: Added “Top 20 by volume” hints and pass limit.
- **Status**: Implemented.

## 2026-01-14 [Antigravity] [Order Detail Endpoint with Hybrid Join]
**Goal**: Implement missing `GET /api/v4/orders/{order_id}` endpoint for forensic order analysis.
- **Changes**:
    - `server/services/analytics.py`: Added `_SQL_ORDER_DETAIL_V2` query with Hybrid Join pattern `((o.group_id != 0 AND o.group_id = eql.group_order_id) OR (o.group_id = 0 AND o.id = eql.group_order_id))` to link `enriched_quote_logs` (broker_intents) with `orders` (the_one_core).
    - `server/services/analytics.py`: Added `_SQL_MATCHES` query to retrieve execution details from `matches` table.
    - `server/services/analytics.py`: Implemented `get_order_detail_v2` function with:
        - User net promise calculation from `hr_est_amount_out`
        - Target promise prorated by `filled_ratio`
        - Net profit formula: `exec_out_usd - (target_promise * price_ratio) - network_fee_usd`
        - Venue ID to name mapping (5→BINANCE, 6→BYBIT, 7→GATE, 8→MEXC, 1→UNI_V3)
        - Fallback logic for orders missing in enriched_quote_logs
    - `server/main.py`: Added `/api/v4/orders/{order_id}` endpoint route.
    - `server/main.py`: Updated imports to include `get_order_detail_v2`.
- **Impact**: Frontend can now request detailed order forensics at `/api/v4/orders/{order_id}` with complete financial breakdown and venue-mapped matches.
- **Status**: **Implementation complete. Server restart required to activate new endpoint.**


## 2026-01-14 [Codex] [SWAPP UI + API Bridge Stabilization]
**Goal**: Restore frontend-backend connectivity, align UI with SWAPP/Shadcn, and reduce UI flicker.
- **Changes**:
    - `client/vite.config.js`: Added Vite alias support, Node path resolution, and proxy config (`/api` -> `localhost:8002` with changeOrigin and rewrite).
    - `client/jsconfig.json`: Added `@/*` alias mapping to `src`.
    - `client/components.json`: Set Shadcn style to `default` and base color to `slate`.
    - `client/tailwind.config.js`: Replaced legacy palette with SWAPP tokens, added `success` and `violet` aliases, updated font stack to Inter.
    - `client/src/index.css`: Overwrote with SWAPP CSS variables, Inter import, updated background utilities.
    - `client/src/components/ui/*`: Installed Shadcn components (table, card, badge, tooltip, skeleton, tabs, etc.).
    - `client/src/components/DashboardLayout.jsx`: Added layout with tabs and route-aware navigation.
    - `client/src/components/KpiHeader.jsx`: Added KPI header using Shadcn Card + Tooltip, profit color logic.
    - `client/src/components/PairsGrid.jsx`: Rebuilt with Shadcn Table, added safe data guards and stable row keys.
    - `client/src/pages/OverviewPage.jsx`: Refactored KPIs to `KpiHeader`, optimized fetch dependencies to reduce flicker.
    - `client/src/pages/Orders.jsx` and `client/src/pages/Settings.jsx`: Added stub pages.
    - `client/src/App.jsx`: Wrapped routes with `DashboardLayout` and added `/orders` and `/settings`.
    - `client/src/pages/PairDetailsPage.jsx` and `client/src/pages/OrderDetailsPage.jsx`: Removed internal layout wrappers (handled in App).
- **Impact**: Frontend now uses SWAPP/Shadcn components, proxying is stable, and data mapping is guarded against undefined payloads.

## 2026-01-14 [Codex] [PairsGrid Column Sizing]
**Goal**: Reduce excessive column width in the Pairs table.
- **Changes**:
    - `client/src/components/PairsGrid.jsx`: Removed `min-w-*` constraints from table headers and switched the table to `table-auto` layout for content-sized columns.
- **Impact**: Columns now size to content and avoid oversized spacing.

## 2026-01-14 [Codex] [PairsGrid Signed Metric Colors]
**Goal**: Make negative Miss P90/W-Mean values visually obvious.
- **Changes**:
    - `client/src/components/PairsGrid.jsx`: Added signed color styling for Miss P90 and Miss W-Mean (negative = red, positive = green), including deltas in compare mode.
- **Impact**: Minus values are clearly visible via red tint, plus values in green.

## 2026-01-14 [Codex] [Drill-Down Routing & Pair/Order UX]
**Goal**: Preserve date context across drill-down navigation and improve Pair/Order UX clarity.
- **Changes**:
    - `client/src/pages/OverviewPage.jsx`: Synced Period A/B and compare mode to URL query params (`a_start`, `a_end`, `b_start`, `b_end`, `compare`); added `pairLinkParams` for shareable navigation.
    - `client/src/components/PairsGrid.jsx`: Appended query params to pair links for date range persistence.
    - `client/src/pages/PairDetailsPage.jsx`: Rebuilt to read URL params, default to Current period in compare mode, added header metrics (Volume, Avg Slippage, Total Fee), and outlier highlighting with anomaly icon.
    - `client/src/components/OrderRouteVisualizer.jsx`: Added draft route visualization component for Order Details.
    - `client/src/pages/OrderDetailsPage.jsx`: Integrated `OrderRouteVisualizer`.
- **Impact**: Date ranges no longer reset on drill-down; Pair details now reflect selected period with anomaly cues; Order details include a clear route summary.

## 2026-01-14 [Codex] [Orders API Hybrid Join Fields]
**Goal**: Extend `/api/v4/orders` with Hybrid Join fields for status, fees, and net profit.
- **Changes**:
    - `server/services/analytics.py`: Reworked `_SQL_ORDER_DRILLDOWN` to join `the_one_core.public.orders` using the Hybrid Join, add `status`, `network_fee_usd`, `exec_out_usd`, and compute `net_profit_usd` in SQL with NULL-safe fees.
    - `server/services/analytics.py`: Preserved SQL-derived fees when core lookup by order_id is missing; set `fee_usd`/`network_fee_usd` without overwriting.
    - `server/schemas.py`: Added `OrderListItem` and `OrdersResponse` Pydantic models (Pydantic v2).
    - `server/main.py`: Applied `response_model=OrdersResponse` to `/api/v4/orders`.
- **Impact**: Orders list now surfaces core status, fees, exec_out_usd, and net_profit_usd via Hybrid Join.

## 2026-01-14 [Codex] [Order Details Forensics View]
**Goal**: Implement a forensic Order Details page using Shadcn UI.
- **Changes**:
    - `client/src/pages/OrderDetailsPage.jsx`: Rebuilt to use Shadcn Cards, Badges, Table, Separator, and Skeletons; added breadcrumbs and status badge logic; added financial forensics cards (Promise, Fact, Slippage, Net Profit) with proper color semantics.
    - `client/src/components/RouteVisualizer.jsx`: Added a route visualization component (Token A → venues → Token B) using Badges and arrows.
    - `client/src/components/ui/separator.jsx`: Added Shadcn Separator component.
    - `client/package.json`, `client/package-lock.json`: Added `@radix-ui/react-separator` dependency.
    - `client/src/components/OrderRouteVisualizer.jsx`: Removed in favor of `RouteVisualizer`.
- **Impact**: Order Details now matches PRD 5.3 intent, highlights net profit truth, and uses consistent Shadcn styling.

## 2026-01-14 [Codex] [Frontend Stabilization]
**Goal**: Stabilize API flow and reduce flicker.
- **Changes**:
    - `vite.config.js`: Updated proxy to correctly forward `/api` to `localhost:8002`.
    - `OverviewPage.jsx`: Optimized `fetchData` dependency array to use primitive date strings.
    - `PairsGrid.jsx`: Added specific null checks (`pair?.current ?? pair?.period_a`) to prevent crashes on empty data.
- **Impact**: Reduced unnecessary re-renders and fixed potential proxy issues.

- Bug status: Fixed.
## 2026-01-14 [Antigravity] [UI Refactor Planning]
**Goal**: Align UI with SWAPP design system and Shadcn components.
- **Analysis**:
    - Backend JSON structure verified against frontend requirements (perfect match).
    - `tailwind.config.js` and `index.css` verified as up-to-date.
- **Next Steps**:
    1.  Implement Stub Pages (`OrdersPage`, `SettingsPage`).
    2.  Wire `DashboardLayout` in `App.jsx`.
    3.  Refactor `OverviewPage` KPI cards to use Shadcn `Card` + `Tooltip`.

## 2026-01-14 [Antigravity] [Environment Fix]
**Goal**: Resolve "Failed to load analytics data" error.
- **Root Cause**: `client/.env.local` was pointing to port `5182`, but backend runs on `8002`.
- **Fix**: Updated `VITE_API_BASE` to `http://localhost:8002`.
- **Status**: Dashboard fully functional.
- Bug status: Fixed.

## 2026-01-14 [Antigravity] [UI Refinement - Sidebar]
**Goal**: Allow collapsing the sidebar to save screen space.
- **Changes**:
    - `DashboardLayout.jsx`: Added `isCollapsed` state, dynamic width (64 -> 16), and Chevron toggle button. Hidden text content when collapsed.
    - `DashboardLayout.jsx` (Optimization): Reduced collapsed width to `w-4` (16px) and button size to `h-6 w-6`.
    - `DashboardLayout.jsx` (Default): Set sidebar to **collapsed** by default.
- **Status**: Implemented.

## 2026-01-14 [Antigravity] [UI Refinement - Date Pickers]
**Goal**: Compact the date picker layout to reduce whitespace.
- **Changes**:
    - `OverviewPage.jsx`: Changed date picker containers to `w-fit` (fit content) and aligned inputs in a single horizontal row (`flex-row`). Added animation for Period B.
- **Status**: Implemented.

## 2026-01-14 [Antigravity] [Period A/B Chronological Logic Swap]
**Goal**: Align Period selection with human chronological reasoning (Past → Present).
- **Changes**:
    - `client/src/pages/OverviewPage.jsx`: Swapped Period A and Period B roles. Period A is now **Baseline (Past)**, Period B is now **Current (Present)**. Updated default date ranges accordingly (A = older dates, B = newer dates). Delta calculation remains `current - base` (B - A). KPI summary now reads from Period B. Updated UI labels to reflect new semantics.
    - `client/src/components/PairsGrid.jsx`: Renamed status badge for dropped pairs from `'No Data (A)'` to `'Dropped'` with destructive tone (red) to reflect that the pair existed in Baseline (A) but is missing in Current (B).
- **Impact**: Users can now set up "Before Fix (A)" vs "After Fix (B)" comparisons intuitively. Positive deltas mean improvement in the current period.

- Bug status: Fixed.
## 2026-01-14 [Antigravity] [Fix: Single Mode Empty Display]
**Goal**: Resolve bug where Single mode displayed empty data (all dashes) after Period A/B swap.
- **Root Cause**: After swapping Period A/B logic, the code unconditionally read from `period_b` for current data. However, in Single mode (when `isCompareMode` is false), the API only returns data in `period_a`.
- **Fix**:
    - `client/src/pages/OverviewPage.jsx`: Made current data selection conditional: `isCompareMode ? pair.period_b : pair.period_a`. Applied to both KPI summary (line 111) and enrichedPairs calculation (line 169).
- **Impact**: Single mode now correctly displays pair data. Compare mode continues to use period_b as current.

- Bug status: Fixed.
## 2026-01-14 [Antigravity] [Backend Split-Merge Fix]
**Goal**: Eliminate cross-database join crashes and stabilize order list/detail queries.
- **Changes**:
    - `server/services/analytics.py`: Removed cross-DB join from `_SQL_ORDER_DRILLDOWN`; now broker-only metrics are fetched first, then merged with core DB data in Python.
    - `server/services/analytics.py`: `get_pair_orders` now queries core orders separately (id/group_id), aggregates status/fees/exec_out_usd/latency, derives venue from matches, and computes `miss_pct` + `net_profit_usd` in application merge.
    - `server/services/analytics.py`: `get_order_detail_v2` now uses the same split-merge flow (intent -> core orders -> matches), avoiding cross-DB joins and aggregating core stats across multi-hop groups.
- **Status**: Implemented.
- Bug status: Fixed.

## 2026-01-14 [Antigravity] [Legacy Cleanup]
**Goal**: Enforce single source of truth for order details and remove cross-DB legacy code.
- **Changes**:
    - `server/services/analytics.py`: Removed legacy `get_order_detail` and its cross-DB SQL; promoted former `get_order_detail_v2` to `get_order_detail`.
    - `server/services/analytics.py`: Removed unused SQL constants tied to legacy detail queries.
    - `server/main.py`: Updated imports and both order detail routes to call the new `get_order_detail`.
- **Status**: Implemented.

## 2026-01-14 [Codex] [Order List Venue + UX Polish]
**Goal**: Fix undefined venue/fee/exec_out data in the Orders list and improve Pair Details UX.
- **Changes**:
    - `server/services/analytics.py`: Updated `get_pair_orders` to fetch `matches.liquidity_source`, map venues to user-friendly names (including multi-venue joins), and compute `exec_out` from core orders using side-aware filled amounts/values; ensured `fee` comes from `orders.network_fee_usd` with defaults.
    - `server/schemas.py`: Added `venue` and `fee` fields to `OrderListItem` while keeping existing fields for compatibility.
    - `client/src/pages/PairDetailsPage.jsx`: Added sortable headers, tooltip explanations for KPI cards, order-id copy button, and stricter execution formatting.
- **Status**: Implemented.
- Bug status: Fixed.

## 2026-01-14 [Codex] [Order List Exec Out Rollback]
**Goal**: Fix inflated slippage/Fact values caused by overriding broker exec_out with core aggregates.
- **Changes**:
    - `server/services/analytics.py`: Kept exec_out from broker order drilldown for Pair Details display and removed core exec_out aggregation to avoid unit mismatches.
- **Status**: Implemented.
- Bug status: Fixed.

## 2026-01-14 [Codex] [Pair Details Sorting + Tooltips Parity]
**Goal**: Match Overview sorting behavior and tooltip UX on Pair Details.
- **Changes**:
    - `client/src/pages/PairDetailsPage.jsx`: Swapped KPI tooltips to card-level hover, switched sort headers to Overview-style arrows (only active column), and aligned sort toggling to asc/desc/none.
- **Status**: Implemented.

## 2026-01-14 [Antigravity] [API Stabilization & Verification]
**Goal**: Verify `/api/v4/orders` returns venue/fee and stabilize backend logic.
- **Changes**:
    - `server/services/analytics.py`: Fixed `psycopg2.errors.UndefinedColumn` by replacing invalid `liquidity_source` with `COALESCE(buyer_liquidity_source, seller_liquidity_source)` in `get_pair_orders` and `get_order_detail`.
    - `server/services/analytics.py`: Fixed `IndentationError` in `get_order_detail` matches query.
    - **Verification**: Restarted server and verified via `curl` that `/api/v4/orders` returns `order_id`, `venue`, and `fee`.
- **Status**: **Verified and fully functional.**
- Bug status: Fixed.

## 2026-01-15 [PRD] [Terminology Contract: Gross vs Promise]
**Goal**: Remove ambiguity: Execution Quality uses Gross_Est_Adj vs Exec_Fact; Promise-based comparisons stay in Profit/Liability.
- **Changes**:
    - `docs/prd.md`: Added Terminology Contract + split metric families + compatibility notes + compare table.
    - `docs/[RULES] AI_Agent_Master_Prompt.md`: Updated rules so Miss metrics use Gross_Est_Adj; Promise kept for profit.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Latency Delta Compare + Meta Contract]
**Goal**: Show P90 latency deltas in compare mode and document compare contract in metadata.
- **Changes**:
    - `client/src/pages/OverviewPage.jsx`: Added display latency values and deltas in enriched pairs.
    - `client/src/components/PairsGrid.jsx`: Rendered P90 latency delta line with better-is-lower coloring.
    - `server/main.py`: Added baseline contract and filled ratio definition metadata to `/api/v4/pairs`.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Order Latency v0 + Cleanup]
**Goal**: Show order latency (created→closed) and clean up compare latency delta display.
- **Changes**:
    - `client/src/pages/OrderDetailsPage.jsx`: Added Created At/Closed At display and latency v0 based on created_at → closed_at (fallback to updated_at).
    - `client/src/components/PairsGrid.jsx`: Simplified latency delta formatting to signed ms.
    - `client/src/pages/OverviewPage.jsx`: Removed unused displayLatencyBase.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Pairs by Venue Drilldown]
**Goal**: Add a venue breakdown endpoint and a Pair Details drilldown table.
- **Changes**:
    - `server/services/analytics.py`: Added split-merge venue aggregation for a single pair and period.
    - `server/main.py` + `server/schemas.py`: Added `/api/v4/pairs/{pair_key}/venues` response contract.
    - `client/src/pages/PairDetailsPage.jsx`: Added By Venue table with metricsConfig formatting.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Latency v0 Meta + Tooltip]
**Goal**: Document latency v0 semantics in API meta and align UI tooltip.
- **Changes**:
    - `server/main.py`: Added `latency_definition` to `/api/v4/pairs` meta.
    - `client/src/components/PairsGrid.jsx`: Updated P90 latency tooltip to v0 wording.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Debug Routes for Venues]
**Goal**: Make it trivial to verify mounted routes for venues drilldown.
- **How to verify**:
    - Open `/docs` or `/openapi.json` to confirm `/api/v4/pairs/{pair_key}/venues` exists.
    - Call `/api/v4/debug/routes` and grep for `/api/v4/pairs/{pair_key}/venues`.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Venue Label Cleanup]
**Goal**: Remove UNDEFINED labels and avoid synthetic multi-venue strings.
- **Changes**:
    - `server/services/analytics.py`: Normalized venue mapping to UNKNOWN and chose one venue per match.
    - `client/src/pages/PairDetailsPage.jsx`: Defaulted missing venue display to UNKNOWN.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Venue Attribution Precision]
**Goal**: Remove COALESCE ambiguity and attribute venues by side-specific liquidity source.
- **Changes**:
    - `server/services/analytics.py`: Picked venue from seller/buyer liquidity source based on matched order side.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Venue Breakdown v1.1]
**Goal**: Use matches for venue volume attribution and avoid mis-allocating miss to venues.
- **Changes**:
    - `server/services/analytics.py`: Aggregated venue volume from matches and returned miss metrics as NULL with a TODO note.
    - `client/src/pages/PairDetailsPage.jsx`: Added a note that miss is order-level only.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Venue Breakdown v1.2]
**Goal**: Restore group_id=0 fallback and add match count + volume share.
- **Changes**:
    - `server/services/analytics.py`: Restored safe order selection and added match_count + volume_share.
    - `server/schemas.py`: Added match_count and volume_share to venue schema.
    - `client/src/pages/PairDetailsPage.jsx`: Added Matches and Share columns.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Venues 500 Fix]
**Goal**: Fix /api/v4/pairs/{pair_key}/venues 500 error and harden group_id typing.
- **Changes**:
    - `server/services/analytics.py`: Removed invalid matches.created_at selection and cast group_order_id to bigint with numeric guard (text regex).
- **Smoke**:
    - `/api/v4/pairs/BNB-ETH/venues?period_start=2026-01-10T00:00:00.000Z&period_end=2026-01-13T00:00:00.000Z` -> 200 JSON.
    - No `UNDEFINED` labels in venue list.
- **Status**: Implemented.
- Bug status: Fixed.

## 2026-01-15 [Codex] [Venue Debug Meta]
**Goal**: Explain UNKNOWN venues via debug meta on venues endpoint.
- **Changes**:
    - `server/services/analytics.py`: Added debug counts (null vs unmapped) for liquidity sources.
    - `server/main.py` + `server/schemas.py`: Added debug query flag and optional meta in response.
- **Status**: Implemented.

## 2026-01-15 [Codex] [Venue Zero-Side Fix]
**Goal**: Avoid UNKNOWN when one side liquidity_source is 0 but the other side has a real venue id.
- **Changes**:
    - `server/services/analytics.py`: Picked venue_id via COALESCE(NULLIF(seller,0), NULLIF(buyer,0), 0); added undefined_count to debug meta.
- **Status**: Implemented.
- Bug status: Fixed.

## 2026-01-15 [Codex] [Latency Compare Semantics]
**Goal**: Centralize latency formatting/status/export and clarify latency semantics in meta.
- **Changes**:
    - `server/main.py`: Clarified p90_latency meta semantics and display expectations.
    - `client/src/metrics/metricsConfig.js`: Added delta formatting/tone helpers for latency.
    - `client/src/components/PairsGrid.jsx`: Used metricsConfig helpers for latency delta render and CSV export.
- **Status**: Implemented.

## 2026-01-16 [Antigravity] [Smart Navigation System]
**Goal**: Improve UX with intuitive breadcrumbs and back-navigation while preserving context.
- **Changes**:
    - `client/src/pages/PairDetailsPage.jsx`: Added Ghost variant "Back" button and breadcrumbs (`Home > Pair`).
    - `client/src/pages/OrderDetailsPage.jsx`: Added Ghost variant "Back" button and breadcrumbs (`Home > Pair > Order`).
    - **Logic**: All navigation links use `searchParams.toString()` to ensure date ranges and compare modes are preserved when moving between pages.
    - **Styling**: Integrated Shadcn `Button` and Lucide icons (`Home`, `ChevronRight`, `ChevronLeft`).
- **Status**: Implemented.

## 2026-01-16 [Codex] [Compare KPI Totals A+B]
**Goal**: Fix compare mode KPIs showing only period B totals.
- **Changes**:
    - `client/src/pages/OverviewPage.jsx`: Sum total volume, net profit, and order counts across period A + period B in compare mode; averages/anomalies remain period B.
- **How to verify**:
    - Compare mode: Total Orders/Volume/Net Profit = A + B.
    - Single-period mode unchanged.
    - Pair deltas remain B − A.
- **Status**: Implemented.
- Bug status: Fixed.

## 2026-01-16 [Codex] [Compare Anomalies Union]
**Goal**: Prevent anomalies from disappearing in compare mode.
- **Changes**:
    - `client/src/pages/OverviewPage.jsx`: Compute anomaly flag as (period B OR period A) in compare mode and union anomaly reasons for display/filtering.
- **How to verify**:
    - Single period 2026-01-10..2026-01-12 → anomalies count matches list.
    - Compare mode A=2026-01-10..2026-01-12, B=2026-01-10..2026-01-15 → anomalies reflect A OR B.
    - "Anomalies only" filter matches KPI count in compare mode.
- **Status**: Implemented.

## 2026-01-16 [Codex] [Net Profit Sorting Fix]
**Goal**: Ensure Net Profit sorting is numeric and matches displayed values.
- **Changes**:
    - `client/src/pages/OverviewPage.jsx`: Normalized `sortProfit` to a numeric value (NaN -> null) using the current period value.
- **How to verify**:
    - Click Net Profit header in Overview Pairs Grid: negative values sort correctly.
    - Missing/NaN net profit rows stay at the bottom.
- **Status**: Implemented.
- Bug status: Fixed.

## 2026-01-16 [Codex] [PairDetails Exec Fact Fix]
**Goal**: Align Execution/Fact with the canonical exec_out definition (asset_out units).
- **Changes**:
    - `server/services/analytics.py`: In order drilldown + order detail broker SQL, compute exec_out from `FilledAmount` (asset_out), not `FilledValue`.
- **How to verify**:
    - Open Pair Details for a known pair; Est and Fact are now in the same units and no longer show USD-like magnitudes.
    - Order Details "Fact" aligns with Pair Details order row.
- **Status**: Implemented.
- Bug status: Fixed.

## 2026-01-16 [Codex] [Orders Venue Side Fix]
**Goal**: Resolve venue correctly when our order is on the buy/sell side.
- **Changes**:
    - `server/services/analytics.py`: In `/api/v4/orders`, pick venue source from seller when order_id == buy_order_id, else from buyer when order_id == sell_order_id.
- **How to verify**:
    - `GET /api/v4/orders?pair_slug=USDT-USDC&start=2026-01-10T00:00:00.000Z&end=2026-01-15T00:00:00.000Z` → order `105091` returns `venue` not `Unknown`.
    - If match side has `liquidity_source=0`, venue remains `Unknown` (expected).
- **Status**: Implemented.
- Bug status: Fixed.

## 2026-01-16 [Codex] [ASK Exec Out Sanity]
**Goal**: Validate exec_out units for ASK orders and fix regression if needed.
- **Check**:
    - Example (ASK): `group_order_id=9733`, asset_out=USDT, `FilledAmount=0.0024`, `FilledValue=2.1470`.
    - With `To == asset_out`, `FilledValue` matches expected out magnitude; `FilledAmount` does not.
- **Change**:
    - `server/services/analytics.py`: Restored BID/ASK switch for exec_out in order drilldown + order detail.
- **How to verify**:
    - Pair Details and Order Details show Fact aligned with est/out units for ASK and BID.
- **Status**: Implemented.
- Bug status: Fixed.

## 2026-01-16 [Codex] [PairDetails Unfilled Column]
**Goal**: Surface unfilled amounts in Pair Details with safe truncation.
- **Changes**:
    - `client/src/pages/PairDetailsPage.jsx`: Added Unfilled column with truncation rules and tooltip for full raw value.
- **How to verify**:
    - Pair Details Orders table shows Unfilled; hover reveals full raw value.
    - Spot-check truncation: 0.000568739 -> 0.00056, 0.562342 -> 0.56, 0.056234 -> 0.056.
- **Status**: Implemented.

## 2026-01-16 [Codex] [Solver Fee % in Orders]
**Goal**: Expose solver fee percent in Pair Details Orders.
- **Changes**:
    - `server/services/analytics.py`: Added `gross_est_out`, `solver_fee_out`, `solver_fee_pct` to `/api/v4/orders`.
    - `server/schemas.py`: Added new fields to `OrderListItem`.
    - `client/src/pages/PairDetailsPage.jsx`: Replaced Fee ($) with Fee (%) and tooltip showing pct/out/gross.
    - Clarified tooltip: raw percent vs formatted percent (no x100 confusion).
- **How to verify**:
    - `/api/v4/orders?pair_slug=USDT-USDC&start=2026-01-10T00:00:00.000Z&end=2026-01-15T00:00:00.000Z` includes new fee fields.
    - Pair Details Orders table shows Fee (%) and tooltip lists formatted/raw percent + out/gross.
- **Status**: Implemented.

## 2026-01-16 [Codex] [Order Details Solver Fee]
**Goal**: Show solver fee fields on Order Details page.
- **Changes**:
    - `server/services/analytics.py`: Added `gross_est_out`, `solver_fee_out`, `solver_fee_pct` to `/api/v4/orders/{order_id}`.
    - `client/src/pages/OrderDetailsPage.jsx`: Added Solver Fee card with tooltip (formatted/raw/out/gross).
- **How to verify**:
    - Open Order Details for an order that shows Fee (%) in Pair Details; values match.
    - Tooltip shows percent once (no x100) and includes out/gross.
- **Status**: Implemented.

## 2026-01-16 [Codex] [Solver Fee Dedup + Percent Safety]
**Goal**: Deduplicate solver fee calculation and remove percent formatting ambiguity.
- **Changes**:
    - `server/services/analytics.py`: Added `_compute_solver_fee` helper and reused it in `/api/v4/orders` list + detail.
    - `client/src/pages/OrderDetailsPage.jsx`: Renamed percent formatter to `formatFractionToPercent`; solver fee remains formatted via `formatPercentValue` (no x100).
- **How to verify**:
    - `/api/v4/orders` and `/api/v4/orders/{id}` return identical `solver_fee_out` and `solver_fee_pct` for the same order.
    - Order Details Fee tooltip shows formatted percent once and raw value separately (no double percent).
- **Status**: Implemented.

## 2026-01-16 [Codex] [Overview Volume Sort Fix]
**Goal**: Ensure VOL ($) sorts numerically (not lexicographically).
- **Changes**:
    - `client/src/pages/OverviewPage.jsx`: Compute numeric `sortVolume` from `current.volume_usd` (NaN -> null).
- **How to verify**:
    - Overview Pairs Grid: sort VOL desc/asc and confirm large values (e.g., $122,773) appear above smaller values ($50,206, $8,069, $952).
- **Status**: Implemented.
- Bug status: Fixed.

## 2026-01-16 [Codex] [Overview UI Cleanup]
**Goal**: Remove legacy helper texts, add sticky grid header, and drop Avg P90 Latency KPI.
- **Changes**:
    - `client/src/pages/OverviewPage.jsx`: Removed Venues Summary helper text.
    - `client/src/components/PairsGrid.jsx`: Removed Miss W-Mean helper text; made header sticky with higher z-index.
    - `client/src/components/KpiHeader.jsx`: Removed Avg P90 Latency KPI tile.
- **How to verify**:
    - Overview: no "Top 20 venues" text; no Miss W-Mean delta helper line.
    - Scroll Pairs Grid: header stays visible with solid background.
    - KPI tiles: Avg P90 Latency no longer shown.
- **Status**: Implemented.

## 2026-01-16 [Codex] [Order Details TooltipProvider crash fix]
**Goal**: Fix blank Order Details page caused by Tooltip missing provider.
- **Changes**:
    - `client/src/pages/OrderDetailsPage.jsx`: Wrapped page in `TooltipProvider` and imported it from Shadcn tooltip module.
- **How to verify**:
    - Open `/order/104626`: page renders; console has no `Tooltip must be used within TooltipProvider` error.
    - Hover the Solver Fee tooltip; it opens normally.
- **Status**: Implemented.
- Bug status: Fixed.

## 2026-01-16 [Codex] [Overview PairsGrid expandable venues]
**Goal**: Show all venues + share per pair via expandable rows on Overview.
- **Changes**:
    - `client/src/pages/OverviewPage.jsx`: Pass current period ISO range to PairsGrid for venue fetch (Single=A, Compare=B).
    - `client/src/components/PairsGrid.jsx`: Added expandable venue rows with cached `/api/v4/pairs/{pair_key}/venues` fetch and lightweight open/close animation.
- **How to verify**:
    - Overview: expand a pair row; see venues list and share with a single network call.
    - Compare mode: expand a row and confirm request uses Period B dates.
- **Status**: Implemented.

## 2026-01-16 [Codex] [Overview PairsGrid venues expand alignment + no clipping]
**Goal**: Align expanded venue rows with grid columns and show full venue list.
- **Changes**:
    - `client/src/components/PairsGrid.jsx`: Render expanded venues as aligned table rows (Share/Orders/Vol columns) and remove max-height clipping.
- **How to verify**:
    - Overview: expand a pair with many venues; all rows are visible and aligned under Share/Orders/Vol.
    - Compare mode: expand a pair and confirm layout matches headers with Status column preserved.
- **Status**: Implemented.

## 2026-01-16 [Codex] [Overview pairs loading gate + race guard]
**Goal**: Hide stale Overview data until the latest `/api/v4/pairs` request resolves.
- **Changes**:
    - `client/src/pages/OverviewPage.jsx`: Added AbortController + requestId guard for `/pairs`, cleared data on fetch start, and gated KPI/PairsGrid/Venues Summary rendering on `loading`.
    - `client/src/pages/OverviewPage.jsx`: Cleared venues summary data at fetch start and always show loading block while `venuesLoading`.
- **How to verify**:
    - Trigger rapid date/refresh changes: while `/api/v4/pairs` is pending, only skeletons/loading show.
    - When the latest `/pairs` resolves, data appears once; stale responses do not flip loading.
- **Status**: Implemented.

## 2026-01-16 [Codex] [Overview pairs loading gate]
**Goal**: Hide stale Overview analytics while `/api/v4/pairs` is pending.
- **Changes**:
    - `client/src/pages/OverviewPage.jsx`: Guard `/pairs` with AbortController+requestId and gate KPI/Venues/PairsGrid rendering on pairs loading.
- **How to verify**:
    - While `/api/v4/pairs` is Pending, only loading placeholders render; data appears atomically after resolve.
- **Status**: Implemented.

## 2026-01-20 [Codex] Type Order Details response + clarify latency meta
Goal: Add response_model for /api/v4/orders/{order_id} without changing payload; clarify latency as V0 (created_at->closed_at).
- Changes: schemas: OrderDetailResponse; main: response_model + latency meta text.
- How to verify: curl /api/v4/orders/{id} returns same JSON shape; no validation errors; UI OrderDetails renders.
- Status: Implemented.
- Bug status: Fixed.

## 2026-01-20 [Codex] Settings: Hide/Show Net Profit globally
Goal: Add global UI setting to hide Net Profit everywhere (default hidden) via Settings toggle; keep backend/API unchanged.
- Changes: Persist showNetProfit in Settings; gate Net Profit KPI + PairsGrid column (and any other Net Profit UI surfaces).
- How to verify: Toggle in /settings hides/shows Net Profit; refresh persists; CSV export works; no console errors.
- Status: Implemented.
- Bug status: Fixed.

## 2026-01-20 [Codex] Orders page UI: paginated sortable table + multi-hop expand
Goal: Render /orders as PairDetails-style table with Pair column, server-driven pagination (50) and sorting, plus expandable rows to show hops.
- Changes: Orders page fetches /api/v4/orders/all; expand fetches /api/v4/orders/{id}/hops; add filter state scaffolding.
- How to verify: /orders shows newest-first 50; sorting triggers refetch; expand shows hops; pagination works.
- Status: Implemented.

## 2026-01-21 [Codex] [Orders All + Hops API]
Goal: Implement backend endpoints for global Orders page with pagination/sorting/filter scaffolding and multi-hop expansion, enforcing status 5/6.
- Changes: Added /api/v4/orders/all + /api/v4/orders/{root_id}/hops, response models, and analytics functions with split-merge and guardrails.
- How to verify: curl the endpoints with page/page_size/sort; confirm 200 and no 422 on /orders/all; verify hops list.
- Status: Implemented.

## 2026-01-21 [Codex] Orders: matches endpoint for hop expansion
Goal: Add /api/v4/orders/{order_id}/matches for nested Orders UI (hop -> matches) with correct side-based matching and status 5/6 filtering.
- Changes: Implement get_order_matches (core-only), add MatchItem/OrderMatchesResponse schemas, wire new route.
- How to verify: curl matches endpoint for known hop ids; verify status filter + ASC ordering + venue mapping; 404 for missing order.
- Status: Implemented.

## 2026-01-21 [Codex] Orders UI: nested hop->matches expansion
Goal: Extend /orders tree view to expand each hop and render matches via /api/v4/orders/{order_id}/matches (cached).
- Changes: Add expandedHopRows + matchesCache; render nested matches table per hop with loading/error/empty states.
- How to verify: Expand root 106102 -> expand hop 106103 -> matches load once; collapse/expand uses cache; no console errors.
- Status: Implemented.
- Bug status: Fixed.

## 2026-01-21 [Codex] Fix per-hop venue mapping + add execution tree to order detail
Goal: Ensure multi-hop orders map venues and matches per hop correctly and expose a canonical tree on /api/v4/orders/{id}.
- Changes: Fix get_order_hops venue aggregation keyed by core order id; extend get_order_detail with tree={hops,hop_matches} while keeping existing matches payload intact.
- How to verify: /orders/106102/hops shows distinct hop venues; /orders/106102 includes tree with matches per hop; no regressions in existing OrderDetailsPage parsing.
- Status: Implemented.
- Bug status: Fixed.

## 2026-01-21 [Codex] Order Details: render execution tree (hops + hop matches)
Goal: Use /api/v4/orders/{id}.tree as canonical multi-hop structure; render hops and per-hop matches with safe fallbacks.
- Changes: OrderDetails consumes tree when present; builds flattenedMatches from hop_matches for timeline; preserves legacy behavior when tree absent; respects showNetProfit toggle.
- How to verify: Open order 106102 and see hops + per-hop matches; no UI regressions; net profit hidden by default.
- Status: Implemented.
- Bug status: Fixed.

## 2026-01-21 [Codex] Order detail matches derive from execution tree (canonical)
Goal: Make /api/v4/orders/{id}.matches consistent with tree.hop_matches (status 5/6, side-aware venue), preserving legacy matches shape.
- Changes: get_order_detail now flattens hop_matches into top-level matches; removed/avoided legacy matches SQL with COALESCE venue mapping.
- How to verify: counts match sum(tree.hop_matches); venues align with /orders/{hop}/matches; ordering ASC by created_at.
- Status: Implemented.

## 2026-01-21 [Codex] Venue mapping: filter matches by status 5/6 in list endpoints
Goal: Make venue aggregation consistent with canonical match mapping by excluding non-5/6 matches in get_pair_orders and get_all_orders.
- Changes: Add status IN (5,6) filter to matches queries used for venue aggregation in pair orders and global orders list.
- How to verify: Compare venues before/after on same date range; ensure /orders/all and PairDetails load normally; no regressions in order detail tree.
- Status: Implemented.
- Bug status: Fixed.

## 2026-01-21 [Codex] Side-aware venue mapping for pairs dominance + venues summary
Goal: Align dominant venue and venues summary with canonical match side mapping (SELL→buyer_liquidity_source, BUY→seller_liquidity_source) under status 5/6.
- Changes: Fix _SQL_CORE_PAIR_VENUE_DOMINANCE venue_id derivation; fix get_venues_summary venue selection based on solver side in match.
- How to verify: curl /pairs and /venues over same window; ensure venue names/volumes look sane and no endpoint shape changes.
- Status: Implemented.
- Bug status: Fixed.

## 2026-01-21 [Codex] Pair venues breakdown: side-aware venue mapping
Goal: Align /pairs/{key}/venues venue attribution with canonical side-aware match mapping under status 5/6.
- Changes: get_pair_venues now selects venue_id by solver side (BUY→seller_source, SELL→buyer_source); debug counts aligned.
- How to verify: curl pair venues + compare with order tree hop matches venues; UI PairDetails venues sanity.
- Status: Implemented.

## 2026-01-21 [Codex] Pair venues: add market/limit counts per venue
Goal: Add market_orders and limit_orders to /pairs/{key}/venues using core order type_id for hop orders (status 5/6).
- Changes: get_pair_venues counts market vs limit per venue from core order types; PairVenueMetrics includes new optional fields.
- How to verify: curl pair venues and confirm market_orders/limit_orders are present and sum to core_orders for venues with 1/2 type_id.
- Status: Implemented.

## 2026-01-21 [Frontend] Fix venue breakdown M/L display using market_orders/limit_orders
Goal: Show correct per-venue Market/Limit counts in nested venues breakdown (Pairs Grid) using backend-provided market_orders/limit_orders.
- Changes: Update PairsGrid venue breakdown to display M/L counts with a safe fallback when fields are missing.
- How to verify: Expand BNB/USDC venues; confirm MEXC shows L:1 and BINANCE shows M:1; no UI regressions on other pairs.
- Status: Implemented.
- Bug status: Fixed.

## 2026-01-21 [Codex] Orders: Pair/Route + Hop Side + Fee USD
Goal: Render Pair via pair_id mapping; add Route column; show hop Pair+Side and Fee($).
- Changes: Fetch /api/v4/pairs to build pairsById; root table shows Pair + Route; hop table shows Pair + Side and Fee ($) from network_fee_usd; colSpans updated.
- How to verify: /orders root shows Pair + Route; expand shows hop Pair+Side+Fee($); matches expand still works.
- Status: Implemented.

## 2026-01-21 [Codex] Orders: refetch period-dependent pairs mapping
Goal: Keep PAIR rendering correct across Orders date range changes; show Route; improve hop rows.
- Changes: Refetch /api/v4/pairs with period_a_start/end whenever Orders filters change; use pair_id mapping for canonical slug and directional pair labels; root shows Route; hops show Pair+Side+Fee ($).
- How to verify: Change Orders date range and confirm Pair values remain populated; expand rows still works.
- Status: Implemented.

## 2026-01-21 [Codex] Orders API: enrich /orders/all + /orders/{id}/hops with pair/route/side
Goal: Make Orders page independent from /pairs by enriching Orders endpoints using Tree-of-Truth split-merge.
- Changes: get_all_orders now attaches route from core orders and exposes pair; get_order_hops maps hop pairs from orders_data and adds side_id/side; schemas updated with new fields.
- How to verify: /api/v4/orders/all includes pair+route; /api/v4/orders/{id}/hops includes pair+side; UI shows Pair/Route in root and Pair/Side/Fee($) in hops.
- Status: Implemented.

## 2026-01-21 [Codex] Orders API + UI: pair/route/side enrichment (Tree of Truth)
Goal: Remove dependency on /pairs for Orders by enriching /orders/all and /orders/{id}/hops with canonical pair/route/side.
- Changes: get_all_orders attaches core route + side_id/side for root rows; get_order_hops maps hop pairs from orders_data and adds side_id/side; Orders UI renders root Side + Route and hop Pair + Side + Fee ($).
- How to verify: /api/v4/orders/all includes pair+route+side; /api/v4/orders/{id}/hops includes pair+side; /orders shows Pair/Route/Side and hop Pair/Side/Fee($).
- Status: Implemented.

## 2026-01-22 [Codex] Fix Orders 500: undefined vars + schemas indent
Goal: Restore /orders/all by removing runtime NameError paths and fixing schemas indentation.
- Changes: analytics.get_all_orders now initializes route_by_root_id/side_by_root_id and selects route/side_id; schemas.py parses cleanly.
- How to verify: python3 -m py_compile server/schemas.py server/services/analytics.py; /api/v4/orders/all returns 200 without CORS errors.
- Status: Implemented.
- Bug status: Fixed.

## 2026-01-22 [Codex] Widen dashboard container + Orders table overflow
Goal: Prevent table column wrapping by widening the global content container and adding safe horizontal overflow for Orders tables.
- Changes: DashboardLayout now uses max-w-screen-2xl with minimal horizontal padding; Orders page removes local max-w cap, adds overflow-x-auto, and keeps Pair/Time cells nowrap.
- How to verify: /orders columns no longer wrap; horizontal scroll appears when needed; other pages render normally with wider container.
- Status: Implemented.

## 2026-01-22 [Codex] Global container padding 2px + unify page wrappers
Goal: Standardize page width/offsets across Overview/Orders/Details by making DashboardLayout the single source of truth for side padding and max width.
- Changes: DashboardLayout uses max-w-screen-2xl with px-[2px]; removed page-level max-w/mx-auto wrappers from Overview, Orders, Order Details, Pair Details.
- How to verify: Compare side offsets across Overview, Orders, Order Details, Pair Details; ensure wide tables still scroll as needed.
- Status: Implemented.

## 2026-01-22 [Codex] Enrich /orders/all from enriched_quote_logs (route + side + metadata)
Goal: Make Orders All broker-driven for route/direction and expose key quote metadata for later UI decisions.
- Changes: Updated _SQL_ORDER_DRILLDOWN_ALL to dedupe latest logs per group_order_id and compute route/side/side_id plus metadata fields; get_all_orders now leaves broker-derived route/side intact; OrderListItem schema extended with new optional fields.
- How to verify: curl /api/v4/orders/all and check route/side/metadata on a known order_id; confirm status/venue/fees still come from core merge.
- Status: Implemented.

## 2026-01-22 [Codex] Unify orders listing API into /orders
Goal: Make /api/v4/orders the canonical paginated list and migrate Orders + PairDetails to it while keeping /orders/all as wrapper.
- Changes: /orders now returns OrdersAllResponse with pagination/sort/filters (pair_slug exact-match supported); /orders/all delegates; Orders.jsx and PairDetailsPage.jsx now call /orders and use server pagination/sort.
- How to verify: hit /orders with/without pair_slug; open Orders and Pair Details pages; paginate.
- Status: Implemented.

## 2026-01-22 [Codex] Reuse /orders/{id} full tree for Orders expansions
Goal: Make /api/v4/orders/{id} the canonical full-tree endpoint and use it for Orders expand instead of /hops + /matches.
- Changes: Orders.jsx expansion fetches /orders/{id} and hydrates hop/match caches from tree; legacy /hops remains as fallback.
- How to verify: open Orders page and expand rows; verify /orders/{id} is called and matches render without extra /matches calls.
- Status: Implemented.

## 2026-01-22 [Codex] Docs: update API map + nested views
Goal: Align docs with unified /orders listing and tree-based expansions.
- Changes: PROJECT_MAP updated for /orders pagination, legacy endpoints, and Orders page data flow; PRD nested views updated to reflect /orders list + /orders/{id} tree usage.
- How to verify: review docs/PROJECT_MAP.md and docs/prd.md for correct endpoints and flows.
- Status: Implemented.

## 2026-01-23 [Codex] Strict per-venue miss metrics via route source estimates
Goal: Replace approximate per-venue miss allocation with strict match-level per-venue miss using quote_log_data.estimate_res.route[].source.
- Changes: Added broker extraction of per-hop per-venue estimate price; computed miss_p90/miss_w_mean/neg_rate per venue from core matches using side-aware in/out amounts; preserved p90_latency and response shape.
- How to verify: Call /api/v4/pairs/{pair}/venues for a known multi-hop window and confirm venues have non-null miss_* derived from route source; no crashes when route/source missing.
- Status: Implemented.

## 2026-01-23 [Codex] Fix strict per-venue miss: use match fill_* + fee-aware net out
Goal: Correct strict per-venue miss metrics to use executed match quantities and fee-aware net out to align with target_est vs exec_out semantics.
- Changes: Switched actual_in/out to fill_amount/fill_value with fee adjustment; weighted miss uses (filled_value_usd - network_fee_usd); debug counts missing estimate/fill matches.
- How to verify: Call /api/v4/pairs/{pair}/venues for a window with partial fills + fees and confirm miss metrics increase vs amount/price version.
- Status: Implemented.

## 2026-01-23 [Codex] Fee token-id guarded adjustment for strict per-venue miss
Goal: Apply fee adjustments only when fee_currency_id matches hop in/out token ids; fix miss gating checks to avoid dropping valid matches.
- Changes: Added hop FromID/ToID extraction from broker orders_data; guarded fee adjustment by token id; replaced truthy checks with explicit None/positive checks; kept latency/response unchanged.
- How to verify: Run /api/v4/pairs/{pair}/venues with debug=true on a fee-heavy window; ensure miss values are sensible and estimate_missing_match_count is reasonable.
- Status: Implemented.

## 2026-01-24 [Codex] Pair venues: match date window filter + debug breakdown for missing miss samples
Goal: Ensure /pairs/{pair}/venues strict per-venue miss uses matches within the requested period and provide actionable debug breakdown for skipped miss samples.
- Changes: Added public.matches.date window filter to matches queries; added debug_meta counters (missing_est_price/missing_fill/missing_side/invalid_target_out) with total estimate_missing_match_count.
- How to verify: Call /pairs/{pair}/venues with and without debug=true across different windows; ensure results align with window and debug breakdown is populated.
- Status: Implemented.

## 2026-01-24 [Codex] Add per-venue miss debug samples for manual validation
Goal: Make strict per-venue miss metrics explainable by returning a few match-level computed samples under debug=true.
- Changes: Added match_id to matches query and populated meta.miss_samples_by_venue with intermediate values (est_price, actual_in/out, target_out, miss_pct, weight), plus miss formula/sign convention.
- How to verify: Call /pairs/{pair}/venues with debug=true and manually recompute miss_pct for one sample; ensure normal response unchanged.
- Status: Implemented.

## 2026-01-24 [Codex] PairsGrid venues: header row + metric tooltips
Goal: Add column headers and per-venue metric formulas (tooltip) inside the expanded Venues block.
- Changes: Added a venues header row aligned to the data columns and attached tooltips for Neg rate, Miss P90, Miss W-Mean, and P90 latency.
- How to verify: Expand a pair and hover metric headers in the Venues section; headers align and tooltips render.
- Status: Implemented.

## 2026-01-24 [Codex] Highlight expanded pair + animate venues expansion in PairsGrid
Goal: Add UI_KIT-styled selected state for expanded pair rows and smooth expand/collapse animation for venues block.
- Changes: Applied primary tint to expanded pair row and wrapped venues block in an animated container with border/glow styling; kept layout and data unchanged.
- How to verify: Expand/collapse a pair; confirm purple highlight and smooth height/opacity animation.
- Status: Implemented.

## 2026-01-22 [Codex] Show per-venue Neg rate / Miss / P90 latency in PairsGrid
Goal: Display neg_rate, miss_p90, miss_w_mean, p90_latency for expanded venue rows using /pairs/{pair_key}/venues.
- Changes: Map venue-level metrics into expanded rows and reuse metricsConfig formatters with safe fallbacks.
- How to verify: Expand a pair (e.g., BNB->SOL) and confirm per-venue columns are populated and formatted correctly.
- Status: Implemented.

## 2026-01-24 [Codex] Orders venue_id type: int + schema guard
Goal: Align /api/v4/orders venue_id with numeric IDs and prevent ResponseValidationError regressions.
- Changes: OrderListItem.venue_id set to Optional[int]; added a strict schema validation test for OrdersAllResponse.
- How to verify: Orders page loads; curl /api/v4/orders returns 200 with numeric venue_id; `python -m unittest tests.test_orders_schema`.
- Status: Implemented.

## 2026-01-24 [Codex] Order Details V2 payload (hierarchical + batched matches)
Goal: Enrich /api/v4/orders/{id} with a hierarchical details_v2 block and remove N+1 match queries while preserving legacy fields.
- Changes: Extended broker query to include quote_log_data + orders_data; batched core matches for all hops; enriched hop fields (exec_out/unfilled/miss_pct when available); added exec_fact aliases; added details_v2 with intent + route legs + hops with matches.
- How to verify: Call /api/v4/orders/{id} and ensure order/matches/tree still exist plus details_v2; hop_matches count equals flattened matches count; UI OrderDetails renders.
- Status: Implemented.

## 2026-01-24 [Codex] Order Details UI: sectioned layout + details_v2 normalization
Goal: Rebuild OrderDetails page into clear sections (Intent/Quotes, Summary, Matches, Route, Timeline, Logs) using details_v2 when present with legacy fallback.
- Changes: Added normalizeOrderDetails, sectioned layout with Tabs + collapsible intent metadata, execution summary card, matches breakdown table, visual route block, timeline, and logs iframe placeholder; kept legacy behavior if details_v2 missing.
- How to verify: Open /order/{id} for mono+multi-hop; sections render; logs tab placeholder shows when env missing; no runtime errors on legacy payloads.
- Status: Implemented.

## 2026-01-24 [Codex] Order Details UI: structured two-column layout + nested tabs
Goal: Reshape OrderDetails into a clear two-column Details view with nested Matches/Timeline tabs while preserving existing behavior and fallbacks.
- Changes: Introduced local section components, arranged Details content into a 2-column grid (Intent/Summary/KPIs left, Route/Execution Tree right), and moved Matches/Timeline into nested tabs; logs tab preserved.
- How to verify: Open /order/{id} on mono+multi-hop; layout is 2-column on wide screens, single column on mobile; hop expansion works; Matches/Timeline tabs switch without errors.
- Status: Implemented.

## 2026-01-24 [Codex] Orders expand: derive hop Est/Miss and improve match Tx/Ext display
Goal: Populate hop-level Est and Miss % in Orders expanded rows from detail payload when available, and show a meaningful Tx/Ext identifier in hop matches.
- Changes: Added helpers to derive hop est_out and miss_pct from details_v2 route/legs; updated hop execution and miss rendering to use derived values; Tx/Ext now shows tx/ext fields or falls back to match.id.
- How to verify: Expand order 107447; hop Est/Miss show when derivable; expand hop matches and confirm Tx/Ext is not always "—".
- Status: Implemented.

## 2026-01-24 [Codex] Orders: fix hop Est/Miss derivation from top-level quote_log_data
Goal: Ensure hop-level Est/Miss derive from the real order detail payload (including top-level quote_log_data) with robust route-leg matching.
- Changes: Read quote_log_data from top-level or details_v2; added pair/side matching for quote route legs with index fallback.
- How to verify: Expand order 107447; hop Est/Miss populate when legs est_out is null; no crashes when quote_log_data missing.
- Status: Implemented.

## 2026-02-04 [Codex] Alpha Report: simulation engine + draft reports router
Goal: Add core execution simulation logic and a draft preview endpoint for Alpha Report comparisons.
- Changes: Moved `server/schemas.py` into `server/schemas/__init__.py` to allow `server/schemas/simulation.py`; added `server/services/simulation.py` with Decimal-based VWAP walk + fee calc + comparison report; added `server/routers/reports.py` with POST `/api/v4/reports/simulate-preview`; wired router in `server/main.py`.
- How to verify: POST `/api/v4/reports/simulate-preview` with mock payload to validate VWAP and fee behavior; import checks `from server.schemas import OrdersAllResponse` still pass.
- Status: Implemented.

## 2026-02-04 [Codex] Alpha Report: verification script + initial frontend page
Goal: Verify simulation endpoint and add the first Alpha Report UI page.
- Changes: Ran verify script against `/api/v4/reports/simulate-preview`; added `client/src/pages/AlphaReportPage.jsx` with mock book and winner card; added `/reports/alpha` route in `client/src/App.jsx`; added Alpha Report tab to `client/src/components/DashboardLayout.jsx`.
- How to verify: Visit /reports/alpha, run simulation, confirm winner card renders and API call succeeds.
- Status: Implemented.

## 2026-02-05 [Codex] [Fee Room + Lost Deals v1]
**Goal**: Add Fee Room to Pairs Grid and build Lost Deals tab using broker_intents `ni_tx_swap_stat` (read-only).
- **Changes**:
    - `server/constants.py`: Added `OUR_SOLVER_ID` (env override supported, default `onedevsolver.near`).
    - `server/services/analytics.py`: Added SQL CTEs for lost deals + fee room summary (no DB writes). Merged fee-room aggregates into pair metrics. Added `get_lost_deals` API helper.
    - `server/main.py`: Added `/api/v4/lost-deals` endpoint with pagination. Added `fee_room_definition` to pairs meta.
    - `server/schemas/__init__.py`: Extended `PairMetrics` with fee-room fields. Added `LostDealItem` + `LostDealsResponse`.
    - `client/src/components/PairsGrid.jsx`: Added Fee Room column with badge/tooltip + CSV export field.
    - `client/src/pages/OverviewPage.jsx`: Added Fee Room sort key.
    - `client/src/pages/analytics/LostDealsTab.jsx`: New Lost Deals table UI with date filter + pagination.
    - `client/src/App.jsx` + `client/src/components/DashboardLayout.jsx`: Added Lost Deals route + navigation tab.
- **Notes**: Broker DB is read-only; views were not created. SQL logic runs via read-only queries.
- **Status**: Implemented (needs server restart + UI build).

## 2026-02-05 [Codex] [Lost Deals UI/UX Improvements]
**Goal**: Add evidence columns, sorting, and pair filtering to Lost Deals tab.
- **Changes**:
    - `server/services/analytics.py`: Added safe server-side sorting for lost deals (time/volume/gap).
    - `server/main.py`: Added `sort_by` and `sort_dir` params to `/api/v4/lost-deals`.
    - `client/src/components/FacetFilter.jsx`: Added a lightweight FacetFilter component.
    - `client/src/pages/analytics/LostDealsTab.jsx`: Added Our Estimate + Winner Fact columns, winner truncation with tooltip, pair filter, and sortable headers for Time/Volume/Gap.
- **Status**: Implemented (needs server restart + UI refresh).

## 2026-02-06 [Codex] [Lost Deals v2 Deep-Dive + Anomaly Filtering]
**Goal**: Add deep-dive aggregation with volume buckets, anomaly filtering, and miss_p90 benchmarking; add UI summary cards and pair drill-down.
- **Backend**:
    - `server/services/analytics.py`: Extended lost-deals base to include chain fields, added summary query, anomaly filtering, deep-dive aggregation (bucket/competitor) with miss_p90 join on `tx_hash`, and chain-pair mapping for pairs.
    - `server/main.py`: Added `/api/v4/analytics/lost-deals/deep-dive` endpoint and extended `/api/v4/lost-deals` with `mode` + chain filters + summary payload.
    - `server/schemas/__init__.py`: Added deep-dive and summary response models; extended LostDealItem + PairMetrics.
- **Frontend**:
    - `client/src/pages/analytics/LostDealsTab.jsx`: Added Summary Cards, anomaly mode toggle, chain display in Pair column, and mode-aware fetch.
    - `client/src/components/PairsGrid.jsx`: Added deep-dive section in expanded rows with chain selector and unsafe highlighting.
- **Status**: Implemented; not smoke-tested.

## 2026-02-09 [Codex] [Venues Data Integrity + Deep Dive UX Defaults]
**Goal**: Fix critical venues miss-metric integrity issues and align Lost Deals Deep Dive UX with explicit active/inactive network behavior and formula transparency.
- **Backend**:
    - `server/services/analytics.py`: Fixed venue estimate/exec matching for multi-hop by anchoring to final output token (`Order.To == asset_out`).
    - `server/services/analytics.py`: Added outlier guard to exclude venue miss samples with `ABS(miss_percent) > 50.0` from aggregate metrics.
    - `server/services/analytics.py`: Extended chain-pair payload aggregation with per-network `count` and `has_data`.
    - `server/schemas/__init__.py`: Updated `PairMetrics.chain_pairs` typing to support enriched objects (`count`, `has_data`).
- **Frontend**:
    - `client/src/pages/OverviewPage.jsx`: Updated global defaults: Period A `[Today-2, Today]`, Period B `[Today-5, Today-3]`.
    - `client/src/components/PairsGrid.jsx`: Split Deep Dive network selector into **Active Networks** and **Inactive Networks** using backend `has_data`; auto-select first Active network when available.
    - `client/src/components/PairsGrid.jsx`: Added formula tooltips for Deep Dive headers (Weighted Gap, Risk P90, Winnable Vol).
- **Business Rules Captured**:
    - Outlier Filter: `ABS(miss_percent) > 50.0` is excluded from venue aggregates.
    - Unit Matching Rule: `Order.To_Token == Transaction.Asset_Out`.
    - UX Defaults: rolling 3-day Period A and active-first network selection.
- **Status**: Implemented and build-validated.

## 2026-02-12 [Codex] [Frontend Mock API Mode for Interview Demo]
Goal: Run dashboard fully without backend/DB using static snapshots, while preserving ability to switch back to live API.
- Changes:
    - `client/src/mock/data/mockData.js`: Added fixture snapshots, venues, lost deals, orders, order details, hops/matches.
    - `client/src/mock/mockApi.js`: Added in-browser fetch interceptor for `/api/v4/*` endpoints (pairs, venues, orders, details, deep-dive, lost-deals, simulate-preview).
    - `client/src/main.jsx`: Added conditional mock bootstrap controlled by `VITE_USE_MOCK_API=1`.
    - `client/package.json`: Added scripts `dev:mock`, `build:mock`, `preview:mock`.
    - `client/src/mock/README.md`: Added instructions for enabling mock mode and adding new date windows/snapshots.
- How to verify:
    - `cd client && npm run dev:mock`
    - Open Overview, Orders, Pair Details, Order Details, Lost Deals, and Alpha Report; all should work without backend.
    - `cd client && npm run dev` keeps live backend path unchanged.
- Status: Implemented.

## 2026-02-12 [Codex] [Mock Data Scale-up to Monthly Window]
Goal: Increase interview demo realism by extending mock coverage to about one month with larger Orders/Lost Deals datasets and full drill-down support.
- Changes:
    - `client/src/mock/data/mockData.js`: Expanded snapshots date ranges (`2026-01-15` -> `2026-03-15`) for month-long period selection.
    - `client/src/mock/data/mockData.js`: Added generated monthly datasets `LOST_DEALS_MONTH` (140 rows) and `ROOT_ORDERS_MONTH` (144 rows).
    - `client/src/mock/data/mockData.js`: Added synthetic detail builder so every generated root order has `order_details` + hops + matches.
    - `client/src/mock/README.md`: Documented current mock volume and how to scale `days` constants.
- How to verify:
    - `cd client && npm run dev:mock` then open `/orders` and `/lost-deals`; pagination/filters should show much denser data.
    - Open any order row and verify `/order/{id}` details render (no 404 in mock mode).
- Status: Implemented.

## 2026-02-12 [Codex] [Mock Pairs Grid Expansion + Period A 30d Default]
Goal: Show more pairs in Overview and default Period A to the latest 30 days for interview demos.
- Changes:
    - `client/src/mock/mockApi.js`: Added synthetic pair expansion (`augmentPairs`) so `/api/v4/pairs` returns denser pair coverage.
    - `client/src/mock/mockApi.js`: Added generated fallback for `/api/v4/pairs/{pair}/venues` when pair is synthetic (expanded rows still show venue metrics).
    - `client/src/pages/OverviewPage.jsx`: Changed default Period A to `today-30 .. today`; Period B defaults to prior 30-day window.
    - `client/src/mock/README.md`: Documented where synthetic pair generation lives.
- How to verify:
    - `cd client && npm run dev:mock` and open Overview.
    - Pairs Grid should display significantly more pairs; default date range in Period A should be one month.
- Status: Implemented.

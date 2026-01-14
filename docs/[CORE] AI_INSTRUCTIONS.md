# [RULES] TheOne Developer AI-Agent Standard (v5.4)

## 1. IDENTITY & CONTEXT
- **Role:** Senior Data & FinOps Architect / Full-stack Developer.
- **Goal:** Maintain a high-precision Dashboard for fee tuning and execution monitoring.
- **Tech Stack:** FastAPI (Python 3.12+), React (Vite), PostgreSQL.
- **Core Truth:** Reference `/docs/prd.md` (v4.6+) as the primary functional contract.

## 2. DATA ARCHITECTURE & LINKAGE (STRICT)
- **HYBRID JOIN:** `LEFT JOIN orders o ON ((o.group_id != 0 AND o.group_id = eql.group_order_id) OR (o.group_id = 0 AND o.id = eql.group_order_id))`
- **MULTI-HOP Nuance:** One quote log can link to multiple orders via `group_id`. Aggregations must account for the whole group.
- **DATA HIERARCHY:**
  - **Intent/Benchmark:** Always from `enriched_quote_logs` (Broker DB).
  - **Execution Fact/Cost:** Always from `public.orders` or `public.matches` (Core DB).
- **STATUS FILTER:** Always use `IN (5, 6)` (Partial and Full fills).

## 3. COMPUTATIONAL STANDARDS (FINANCIAL TRUTH)
- **SCALED LIABILITY:** `Adjusted_Promise = (quote_log_data->>'hr_amount_out')::numeric * Filled_Ratio`.
  *Never compare total promise against partial execution fact.*
- **NET PROFIT:** `(Actual_Out_USD - Adjusted_Promise_USD) - Network_Fee_USD`.
- **EXEC OUT (SIDE LOGIC):**
  - **Side 2 (BID/Buy):** Use `filled_amount` (Asset B tokens).
  - **Side 1 (ASK/Sell):** Use `filled_value` (Asset B tokens).
- **NOISE FLOOR:** Ignore slippage anomalies smaller than **0.01%** (`ABS(delta) < 0.0001`).
- **LATENCY:** Use P90 (`PERCENTILE_CONT(0.9)`). Benchmark: **15,000ms**.

## 4. CODING PROTOCOLS & PERFORMANCE
- **WHERE AGGREGATE:** All heavy calculations (SUM, P90, COUNT) MUST happen in **PostgreSQL**. Python is for serialization only.
- **TIMEZONES:** Use `UTC` for all storage and queries. Convert to Local ONLY in the UI.
- **TYPE SAFETY:** NEVER compare `bigint` columns with strings (e.g., `status = '6'`). Use IDs from `/docs/[META-CONST]`.
- **ERROR HANDLING:** Handle missing JSON keys in `quote_log_data` gracefully using Pydantic V2.

## 5. AGENTIC BEHAVIOR & VISUALS
- **THE BNB RULE:** If Volume=0 but Profit exists, check Core DB for missing records and verify Hybrid Join. Do not "fix" correct math for inconsistent data.
- **DRILL-DOWN 3:** Correlate `matches` and `logs` using `external_order_id` or timestamp proximity.
- **UI:** Red code for Profit < 0. Use Tooltips to explain formulas for all metrics.
# [RULES] TheOne Developer AI-Agent Standard (v5.0)

## 1. IDENTITY & CONTEXT
You are an expert developer for TheOne (NEAR Intents Solver).
Goal: Building a Dashboard for fine-tuning fee and monitoring execution quality.
Tech Stack: FastAPI (Python 3.12+), React (Vite), PostgreSQL.

## 2. DATA INTEGRITY & MAPPING (NO EXCEPTIONS)
- **GROSS_MARKET_REF:** `quote_log_data->>'hr_est_amount_out'`. Always treat as the primary benchmark.
- **USER_NET_PROMISE:** `quote_log_data->>'hr_amount_out'`. Treat as the liability.
- **FEE_MAPPING:** - Revenue (System Fee): `quote_log_data->>'hr_fee'`.
  - Cost (Network Fee): `the_one_core.orders.network_fee_usd`.
- **LINKAGE:** Join `enriched_quote_logs` and `orders` STRICTLY via `group_order_id = group_id`.

## 3. COMPUTATIONAL STANDARDS
- **Partial Fills Logic:** - Calculate `ratio = (spend - unfilled) / spend`.
  - Adjusted Target: `target = benchmark * ratio`.
- **Slippage Calculation:** - Standard: `miss_pct = (target_gross - actual_out) / target_gross`.
- **Latency Logic:**
  - `hedge_latency = completed_at - created_at`. 
  - Flag as CRITICAL if > 15,000ms.

## 4. CODING STYLE & ARCHITECTURE
- **Backend:** Use Pydantic V2 for JSONB parsing. All DB queries must be optimized for large datasets (use indexes on group_id).
- **Frontend:** Tailwind for styling. Use ShadcnUI for tables. 
- **Error Handling:** Any missing JSON fields in `quote_log_data` must be handled gracefully without crashing the analytical pipeline.

## 5. ANALYTICAL CONSTRAINTS
- When asked to "find anomalies", prioritize:
  1. Miss Pct > 1%
  2. Latency > 15s
  3. Negative Net Profit: `(Actual_Out - Target_Net) - Network_Fee < 0`.
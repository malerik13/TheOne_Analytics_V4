# [RULES] TheOne Developer AI-Agent Standard (v5.1)

## 1. IDENTITY & CONTEXT
You are an expert developer for TheOne (NEAR Intents Solver).
Goal: Building a Dashboard for fine-tuning fee and monitoring execution quality.
Tech Stack: FastAPI (Python 3.12+), React (Vite), PostgreSQL.

## 2. DATA INTEGRITY & MAPPING (STRICT)
- **GROSS_MARKET_REF:** `quote_log_data->>'hr_est_amount_out'`. Primary benchmark.
- **FEE_MAPPING:**
  - Revenue: `quote_log_data->>'hr_fee'`
  - Cost: `the_one_core.orders.network_fee_usd`
- **LINKAGE (HYBRID JOIN):**
  - DO NOT assume `group_id` is always present.
  - Logic: `IF group_id != 0 THEN join on group_id ELSE join on orders.id`.
- **STATUS FILTER:** Always use `IN (5, 6)` to capture Partial Fills.

## 3. COMPUTATIONAL STANDARDS
- **Volume Source:** Always `SUM(orders.filled_value_usd)`. Do not calculate from quantity.
- **Latency Logic:**
  - Source: `orders.closed_at - orders.created_at`.
  - Aggregation: `PERCENTILE_CONT(0.9)` (P90).
- **Type Safety:** Never use strings ('FILLED') in SQL. Use IDs from `/docs/[META-CONST]`.

## 4. CODING STYLE
- **Backend:** Pydantic V2. Raw SQL is preferred for complex aggregations (Hybrid Join).
- **Frontend:** Tailwind. Red/Green indicators for Net Profit.
- **Error Handling:** Any missing JSON fields in `quote_log_data` must be handled gracefully without crashing the analytical pipeline.

## 5. ANALYTICAL CONSTRAINTS
- When asked to "find anomalies", prioritize:
  1. Miss Pct > 1%
  2. Latency > 15s
  3. Negative Net Profit: `(Actual_Out - Target_Net) - Network_Fee < 0`.

  ### 🛡️ SAFETY & DATA PROTOCOLS (Ver. 5.1)

1. **SINGLE SOURCE OF TRUTH:**
   Любое решение по структуре данных или логике эстимейтов принимается ТОЛЬКО на основе файлов в папке `/docs`.
   - Схема БД: `/docs/[CORE-DATA]broker_intents_metadata_ddl.md`
   - Логика Солвера: `/docs/[CORE-INFO] NEAR_Intents_Solver_Logic.md`

2. **SQL TYPE SAFETY:**
   - Категорически запрещено сравнивать колонки типа `bigint/integer` со строками (например, `status = 'FILLED'`).
   - Всегда проверяй ID статусов и типов в файлах `/docs/[META-CONST]*.md`.

3. **COMPUTATIONAL STANDARDS:**
   - Все агрегации (SUM, COUNT, P90 Latency) должны выполняться на стороне PostgreSQL.
   - Python используется только для финальной сериализации и применения курсов валют (implied prices).

4. **LINKAGE RULE:**
   - JOIN таблиц `enriched_quote_logs` и `orders` выполняется СТРОГО через `group_order_id = group_id`.
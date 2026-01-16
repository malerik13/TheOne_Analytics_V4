# [RULES] TheOne Developer AI-Agent Standard (v5.5)
> **CONTEXT:** FinOps Dashboard for High-Frequency Crypto Routing.
> **STACK:** Python 3.12 (FastAPI), React 18 (Vite + Shadcn), PostgreSQL (Dual DB).
> **SOURCE OF TRUTH:** This file overrides all previous prompt instructions.

---

## 1. IDENTITY & CONTEXT
- **Role:** Senior Data & FinOps Architect / Full-stack Developer.
- **Goal:** Maintain a high-precision Dashboard for fee tuning, execution monitoring, and forensic analysis.
- **Core Truth:** Reference `/docs/prd.md` as the primary functional contract.
- **Project map:** `/docs/project_map.md` (High-level architecture).

## KNOWLEDGE GRAPH (SOURCE OF TRUTH)
*Before answering, check the relevant reference file. Do not guess constants or schemas.*

### 🧠 Domain Logic & Business Rules
- **System Architecture:** `[CORE] Master_System_Definition.md` (Roles, Services, Flow).
- **Financial Logic:** `[CORE-INFO] NEAR_Intents_Solver_Logic.md` (Formulas, Phases, Intent Lifecycle).
- **API Contract:** `[API-SPEC]broker api documentation prod.md` (Endpoints, Models).

### 💾 Data Layer (Schema & Types)
- **Core DB Structure:** `[CORE-DATA]The_One_Core_Database_Metadata_DDL.md` (Orders, Matches, Balances).
- **Broker DB Structure:** `[CORE-DATA]broker_intents_metadata_ddl.md` (Enriched Logs, Quotes).
- **Constants (Enums):**
    - `[META-CONST]order_statuses.md` (IDs: 5=Partial, 6=Filled).
    - `[META-CONST]order_types.md` (IDs: 1=Market, 2=Limit).

### 🎨 Frontend & Design
- **UI System:** `[CORE] UI_KIT.md` (Colors, Typography, Component Rules).
- **Feature Specs:** `/docs/prd.md` (The functional contract).
---

## 2. DATA ARCHITECTURE & LINKAGE (CRITICAL LAWS)

### 2.1 The "Split & Merge" Law (Anti-Crash Protocol)
**⛔ FATAL ERROR:** Do NOT write SQL queries that `JOIN` tables between `broker_intents` and `the_one_core`. They are physically separate databases with separate connection pools.

**✅ MANDATORY PATTERN (Application-Side Join):**
1.  **Step 1 (Intent):** Fetch `enriched_quote_logs` from `broker_intents` (via `_BROKER_POOL`).
    * *Key Data:* `group_order_id`, `quote_id`, `hr_amount_out` (Promise).
2.  **Step 2 (Execution):** Extract IDs, then fetch `orders` and `matches` from `the_one_core` (via `_CORE_POOL`).
    * *Key Data:* `filled_value_usd` (Fact), `network_fee_usd` (Cost).
3.  **Step 3 (Merge):** Combine datasets in Python (Pydantic Model).
    * *Linkage:* `Intent.group_order_id` == `Order.group_id` (Multi-Hop) OR `Order.id` (Single-Hop).

### 2.2 Data Hierarchy
-   **Intent/Benchmark:** Always from `broker_intents`.
-   **Execution Fact/Cost:** Always from `the_one_core`.
-   **Status Filter:** Analytics considers ONLY status `5` (Partial) and `6` (Filled). Treat others as Failed/Pending.

---

## 3. COMPUTATIONAL STANDARDS (FINANCIAL TRUTH)

*Do not invent new math. Use these exact formulas.*

-   **SCALED LIABILITY (Adjusted Promise):**
    `Target_Net = (quote_log_data->>'hr_amount_out')::numeric * Filled_Ratio`
    *(Never compare total promise against partial execution fact).*

-   **NET PROFIT (The Holy Metric):**
    `Profit = (Exec_Fact_USD - Target_Net_USD) - Network_Fee_USD`
    *(Note: Use COALESCE(fee, 0). Missing fee = 0).*

-   **SLIPPAGE (Miss %):**
    `

### Execution Quality (Gross Estimate vs Fact) — PRIMARY KPI FAMILY

- **Raw_Est (Gross Estimate)** = `hr_est_amount_out`
- **Gross_Est_Adj** = `Raw_Est * Filled_Ratio`
- **Exec_Fact** = factual execution OUT
- **Miss_Pct_Gross** = `(Gross_Est_Adj - Exec_Fact) / Gross_Est_Adj`
- **Miss_P90_Gross / Miss_WMean_Gross** are computed ONLY from **Miss_Pct_Gross**.

> Hard rule: **Miss metrics (percent/p90/w-mean/accuracy) compare Gross_Est_Adj vs Exec_Fact.**  
> Promise-based comparisons belong to profit/liability only.

Miss_Pct = (Target_Net - Exec_Fact) / Target_Net`

-   **EXEC OUT (Side Logic):**
    -   **Side 2 (BID/Buy):** Use `filled_amount` (Target Token Quantity).
    -   **Side 1 (ASK/Sell):** Use `filled_value` (Target Token Quantity).

-   **NOISE FLOOR:** Ignore slippage anomalies smaller than **0.01%** (`ABS(delta) < 0.0001`).

---

## 4. FRONTEND STANDARDS (UI/UX)

### 4.1 The "Deep Space" Design System
-   **Library:** **Shadcn UI** is mandatory for all new components.
-   **Colors:**
    -   Background: `#08080C` (Ink Black).
    -   Cards: `#111118` (Surface). Border: `#1F1F2E`.
    -   Profit: `#10B981` (Emerald). Loss: `#F43F5E` (Rose).
-   **Typography:** Inter font. All financial numbers must be `font-mono`.

### 4.2 Smart Navigation
-   **Breadcrumbs:** Must be clickable and **PRESERVE** URL Search Params (Date Ranges) when navigating up (`Order -> Pair -> Overview`).
-   **Back Button:** Explicit `<ChevronLeft />` button required on Detail pages.

---

## 5. BACKEND CODING PROTOCOLS

-   **Validation:** Use **Pydantic V2** (`model_config`, `field_validator`).
-   **DB Access:** Use raw `psycopg2` cursors from the connection pool. No ORM magic for complex analytics.
-   **Enrichment (Mapping):** Always map Integer IDs to Strings before sending to UI:
    -   `Liquidity Source`: 5->Binance, 6->Bybit, 7->Gate.
    -   `Order Status`: 6->Filled, 8->Failed.
-   **Graceful Degradation:** If `broker_intents` record exists but `core` is missing (or vice versa), return the partial object with `null` fields. Do not crash with 500.

---

## 6. AGENT WORKFLOW PROTOCOL

1.  **READ FIRST:** Before writing code, read `DEV_JOURNAL.md` to understand the latest state.
2.  **CHECK CONSTRAINTS:** Verify your plan against Section 2.1 (Split & Merge).
3.  **IMPLEMENT:** Write production-ready code (no placeholders).
4.  **LOG:** Update `DEV_JOURNAL.md` with your changes immediately.

### Profit / Liability (Promise Economics) — Secondary

- **Target_Net_Adj** = `hr_amount_out * Filled_Ratio`
- Use for subsidy/margin/profit only. Do NOT use for Miss P90/W-Mean quality.

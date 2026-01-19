# Product Requirements Document (PRD): TheOne Solver Analytics Suite

**Version:** 5.0 (Living Core)
**Date:** 2026-01-14
**Status:** Active Development / Scaling
**Owner:** Yaroslav (QA Lead)
**Architect:** Altair (TheONE Brain)

---

## 1. Goal & Business Value

Создать профессиональный инструмент класса **FinOps & Forensics** для настройки комиссий (Fee Configuration) и глубокого расследования качества исполнения ордеров.

**Главные сценарии:**

1. **Fee Fine-Tuning (Unit Economics):**
* *Profit < 0:* Газ съедает прибыль -> **Поднять Min Fee**.
* *Profit >> 0 (Сверхприбыль):* Мы неконкурентны -> **Снизить Fee** для роста объема.


2. **Forensic Investigation (Execution Quality):**
* Поиск "Тёмной материи": почему ордер есть в интентах, но пропал в матчере?
* Анализ slippage (net/promise, legacy): где мы теряем деньги — на медленном роутере или на плохом CEX-адаптере?



---

## 2. Infrastructure & Tech Stack (Updated)

### 2.1 Frontend (The "Deep Space" UI)

* **Core:** React 18 + Vite.
* **Styling:** Tailwind CSS + **Shadcn UI** (Component Library).
* **Theme:** "Deep Space" (Ink Black `#08080C` bg, Neon Accents).
* **State:** React Router DOM (URL-driven state).
* **Viz:** **Recharts** (для графиков и аналитики).
* **Icons:** Lucide React.

### 2.2 Backend (High-Performance Data Layer)

* **Core:** Python 3.12+ (**FastAPI**).
* **Validation:** **Pydantic V2** (Strict typing & serialization).
* **Database Access:** Raw **psycopg2** with connection pooling (Direct Cursor Control).
* **Architecture:** Stateless REST API.

### 2.3 Data Sources (Dual-Core)

* **Broker DB (`broker_intents`):** Intent logs, Quotes, "Promises".
* **Core DB (`the_one_core`):** Orders, Matches, Balances, "Financial Facts".
* **Timezone:** UTC (Storage/API), Local (UI Display).


### 2.4 Repo & Handoff Docs (Operational)

* **Project Map:** `docs/PROJECT_MAP.md` — структура репозитория, runbook, таблица эндпойнтов.
* **DEV Journal:** `docs/DEV_JOURNAL.md` — журнал изменений и решений.
* **AI Agent Rules:** `docs/[RULES] AI_Agent_Master_Prompt.md` — правила для Codex/агентов и формат задач.

---

## 3. CRITICAL DATA ARCHITECTURE (The "Split & Merge" Protocol)

**⚠️ ARCHITECTURAL LAW:** Прямые SQL JOIN между `broker_intents` и `the_one_core` **ЗАПРЕЩЕНЫ** (физически разные базы).

### 3.1 The "Split & Merge" Pattern

Вместо одного тяжелого SQL-запроса, Бэкенд обязан выполнять агрегацию на уровне приложения (Application-Side Join):

1. **Fetch Intent (Broker DB):**
* Забираем `enriched_quote_logs`.
* Получаем "Обещание" (`hr_amount_out`) и ID группы (`group_order_id`).


2. **Fetch Execution (Core DB):**
* Используя ID из шага 1, забираем факты из `orders` и `matches`.
* Получаем "Факт" (`filled_value_usd`) и "Затраты" (`network_fee_usd`).


3. **Merge (Python Layer):**
* Объединяем данные в Pydantic-модель.
* *Mapping:* `Intent.group_order_id` <-> `Order.group_id` (Multi-Hop) OR `Order.id` (Single-Hop).



---

## 4. COMPUTATIONAL STANDARDS (Financial Truth)

Все финансовые метрики рассчитываются **после** объединения данных (в Python или на финальной проекции).

### 4.0 Terminology Contract (Source of Truth)

This PRD uses **one unambiguous glossary**. If another doc uses different wording, map it to these terms.

- **Raw_Est (Gross Estimate)** = `hr_est_amount_out` (gross/market estimate from solver quote_log_data)
- **Promise (User Commit / Net)** = `hr_amount_out` (what we commit to the user; used for **profit/liability** context only)
- **Solver_Fee_Out** = absolute solver fee in *asset_out* units (prefer `quote_log_data.hr_fee`; fallback: `Raw_Est - User_Est`).
- **Solver_Fee_Pct** = `(Solver_Fee_Out / Raw_Est) * 100` (percent of gross estimate; display as %).
- **Filled_Ratio** = executed share of the order, computed from execution data (see **Filled Ratio definition** below)
- **Gross_Est_Adj** = `Raw_Est * Filled_Ratio` (gross estimate adjusted by executed share)
- **Target_Net_Adj** = `Promise * Filled_Ratio` (net promise adjusted by executed share; **profit/liability** only)
- **Exec_Fact** = factual execution OUT for the order (from `orders_data` / `matches`, per Master System Definition)

**Filled Ratio definition (must be consistent):**
- Preferred (execution truth, per Core definition): `Filled_Ratio = (Spend - UnfilledAmount) / Spend` for the relevant leg(s).
- Alternative representations are allowed only if they are **mathematically equivalent** and clearly documented.

> IMPORTANT: **Execution Quality (Miss / Accuracy) uses Gross_Est_Adj vs Exec_Fact.**  
> Promise-based comparisons are **NOT** used for Miss P90/W-Mean quality KPIs.


### 4.1 Execution Quality (Routing Accuracy) — Gross Estimate vs Fact

These metrics answer: **“How accurate was TheOne gross estimate vs factual execution, adjusted for the executed (filled) share?”**

- **miss_pct_gross** = `(Gross_Est_Adj - Exec_Fact) / Gross_Est_Adj`
- **miss_p90_gross** = `P90(miss_pct_gross)`
- **miss_wmean_gross** = `SUM(Volume_usd * miss_pct_gross) / SUM(Volume_usd)`

**Rules:**
- Miss metrics (**p90/wmean/percent**) MUST be computed from **Gross_Est_Adj vs Exec_Fact**.
- **Unfilled** must be exposed as its own metric/field (do not mix with miss/slippage (net/promise, legacy)).


### 4.2 Profit / Liability (Promise Economics) — Net Promise vs Fact (For Info/Profit)

These metrics answer: **“Did we subsidize / earn vs what we committed to the user?”**  
They are **NOT** the KPI family for execution-quality Miss P90/W-Mean.


### 4.4 Legacy / Compatibility Notes (Do NOT delete legacy info)

Historically, the PRD and UI used “slippage (net/promise, legacy) / Miss %” wording in a **Promise** context. To avoid ambiguity:

- **Miss (Gross)** = execution-quality family (Gross_Est_Adj ↔ Exec_Fact) — the primary KPI for solver accuracy.
- **Miss (Net/Promise)** = promise-liability family (Target_Net_Adj ↔ Exec_Fact) — keep only for profit/liability explanations.

If you see “Target Promise” in legacy text, it maps to **Promise / Target_Net_Adj** and belongs to Profit/Liability, not Execution Quality.


### 4.5 What compares to what (Single Source Table)

| Family | Left (Target) | Right (Fact) | Purpose |
|---|---|---|---|
| Execution Quality | **Gross_Est_Adj** | **Exec_Fact** | Accuracy / Miss P90 / Miss W-Mean |
| Profit / Liability | **Target_Net_Adj** | **Exec_Fact** | Subsidy / Margin / Net Profit |
| Fees | `network_fee` | — | Separate, do not mix into miss |
| Unfilled | `UnfilledAmount` (or derived) | — | Separate, do not mix into miss |

### 4.3 Profit & Loss Formulas (Net Promise / Liability)

> NOTE: This section is **Profit/Liability**. Execution-quality Miss P90/W-Mean lives in **4.1 Execution Quality (Gross)**.

* **Net Profit:** `(Exec_Fact_USD - Target_Promise_USD) - Network_Fee_USD`
* *Важно:* Если `Fee` is NULL -> считать как 0 (COALESCE).


* **Target Promise (Adjusted):** `(quote_log_data->>'hr_amount_out') * Fill_Ratio`
* *Правило:* Никогда не сравнивать полное обещание с частичным исполнением.


* **slippage (net/promise, legacy) (Miss %):** `(Target_Promise - Exec_Fact) / Target_Promise`

### 4.6 Data Enrichment Rules

* **Venue Mapping (CEX):** ID площадок из БД (`5, 6, 7, 8, ...`) должны быть преобразованы в строки (`BINANCE, BYBIT, GATE, ...`) перед отправкой на фронт.
  * **Orders endpoints (list/detail):** venue берём из `the_one_core.matches` с учётом стороны сделки:
    - если `order_id == buy_order_id` → используем `seller_liquidity_source` (контрагент, где реально произошла ликвидность)
    - если `order_id == sell_order_id` → используем `buyer_liquidity_source`
    - `NULL/0` → `Unknown`.


* **Solver Fee (display-only, no business logic change):**
  - `gross_est_out` — gross estimate (out units; предпочтительно из `quote_log_data.hr_est_amount_out` / `estimate_res.*`).
  - `solver_fee_out` — абсолютная fee (out units; предпочтительно `quote_log_data.hr_fee`; fallback: `gross_est_out - user_est_out`).
  - `solver_fee_pct` — относительная fee: `(solver_fee_out / gross_est_out) * 100`.

* **Status Mapping:**
  - `5` -> PARTIAL (Yellow)
  - `6` -> FILLED (Green/Success)
  - `8` -> FAILED (Red/Destructive)


### 4.7 SLA Metrics

* **Latency:** `updated_at - created_at`.
* *Benchmark:* > 15,000 ms = Critical Anomaly.


* **Neg Rate:** % ордеров с отрицательным проскальзыванием.

---

## 5. DASHBOARD STRUCTURE (UI/UX)

### 5.1 General UX Standards

* **Smart Navigation:**
* **Breadcrumbs:** `Home > Pair > Order`. Кликабельны, **сохраняют** фильтры дат (URL SearchParams) при переходе вверх.
* **Back Button:** Явная кнопка возврата на уровень выше.


* **Visual Hierarchy:** Цветом выделяем только деньги (Profit/Loss) и статус. Остальное — приглушенный текст (`muted-foreground`).

### 5.2 Page: Overview (Strategic View)

* **Controls:** Date Range Picker (A/B Compare Mode).

* **KPI Cards (Overview):**
  - **Total Orders**
  - **Total Volume ($)**
  - **Net Profit ($)**
  - **Anomalies**

  **Compare semantics:**
  - Totals (**Orders/Volume/Net Profit/Market/Limit**) в compare показываются как **A + B**.
  - **Anomalies** в compare — **A OR B** (если аномалия была в любом периоде, она должна отображаться и в KPI, и в фильтре таблицы).
  - Delta-метрики в строках пар остаются **B − A**.

* **Pairs Grid:**
  - Заголовки колонок **sticky** при скролле вниз (чтобы сортировка/контекст не терялись).
  - Сортировки для числовых метрик должны быть **строго numeric** (учитывать, что API может вернуть Decimal как строки).

* **Venues Summary:** отображаем текущий список venues (сейчас их 4); без legacy подписи “Top N venues …”.

### 5.3 Page: Pair Details (Tactical View)

* **Drilldown:** Переход из Overview по `pair_slug` с сохранением диапазона дат (и compare-параметров через URL SearchParams).

* **Orders Table (ключевые поля):**
  - `order_id`, `created_at`, `status`, `side`, `venue/venue_id`
  - **Est (Gross / Raw_Est)** — gross estimate out units
  - **Fact (Exec_Fact / exec_out)** — factual execution out units
  - **Unfilled** — отдельная колонка (display: trunc по правилу ниже; tooltip: полное значение)
  - **Miss % (Gross)** — `(Gross_Est_Adj - Exec_Fact) / Gross_Est_Adj`
  - **Net Profit ($)**
  - **Fee (%)** — `solver_fee_pct` (tooltip показывает raw/formatted + `solver_fee_out` + `gross_est_out`)
  - `latency_ms`

  **Unfilled truncation rule (UI-only):**
  - `0.562342…` → `0.56`
  - `0.056234…` → `0.056`
  - `0.0005687…` → `0.00056`

* **Venues Breakdown:** breakdown по venue для выбранной пары.

### 5.4 Page: Order Details (Forensic View)

* **Cards:**
  - Promise / Target (если показываем)
  - Fact (Exec_Fact)
  - Miss % (Gross)
  - Net Profit ($)
  - **Solver Fee (%)** (с tooltip: raw/formatted/out/gross)

* **Matches List + Route Visualizer:** отображаем путь исполнения и матчи.


## 7. ROADMAP: PHASE 2 (INTELLIGENCE & FORENSICS)

### 7.1 Venue Analytics (The "Leaderboard")

**Goal:** Data-driven optimization of routing weights based on factual CEX performance.

* **Concept:** "Venue Performance Leaderboard".
* **Route:** `/analytics/venues`.
* **Metrics:**
* **Volume Share:** % of total flow routed to this venue.
* **Fill Rate:** % of orders successfully filled vs requested.
* **Avg slippage (net/promise, legacy):** Realized deviation per venue.
* **Reject Rate:** Technical failure rate. *Logic: If Gate.io > 20% rejects -> Auto-downgrade in Router.*



### 7.2 Deep Traceability (Log Integration)

**Goal:** "Single Click Debug" — Instant root cause analysis.

* **Tech:** Grafana Loki API integration.
* **UI:** New tab "System Logs" in `OrderDetailsPage`.
* **Logic:** Fetch logs by `trace_id` OR `order_id` within a ±1s window.
* **Value:** Видеть конкретную ошибку драйвера (e.g., *"Binance Error: MinNotional filter failed"*).

### 7.3 Market Replay (Scientific Benchmarking)

**Goal:** Compare execution against "Perfect Market Truth" (Tardis/Historical Data).

* **Concept:** Execution Quality vs Order Book Snapshot.
* **Metric:** **Implementation Shortfall** (Our Price vs Mid-Market Price at T=0).
* **Value:** Detect algorithmic latency and front-running.

### 7.4 Forensic Tools (Data Integrity Monitor)

**Goal:** Visualizing "Broken Links" in the pipeline (Gap Analysis).

* **Concept:** Pipeline Stage Analysis.
* **UI:** Timeline visualizer with Red/Green status indicators:
* `Intent ✅` + `Order ❌` = **Lost in Matcher** (Routing Error).
* `Order ✅` + `Matches ❌` = **Lost in CEX Adapter** (Connectivity Error).
* `Matches ✅` + `Net Profit ❌` = **Calculation/Mapping Error**.

## Новые фичи
- При переключении на вкладку Orders - видны все ордера в хронологическом порядке от самого свежего до самого старого. 50 ордеров на страницу, с пагинацией, колонки и страница должна быть очень похожа на страницу PairDetailsPage, а может быть даже переиспользовать её. 
- При переключении на вкладку Settings, можно будет включать/выключать колонки для отображения на overview (by toggle)
- 🩸 "Bleeding" Alert System (Система раннего оповещения)
Сейчас аналитик сам должен зайти на дашборд и увидеть убыток. Но если случится баг в оракле или CEX-адаптере, мы можем потерять $10k за ночь, пока все спят.
Что добавить: Колокольчик / Telegram-бот уведомления.
Триггеры:
Net Profit < -$5 за сделку (разовый убыток).
Consecutive Failures > 5 (подряд идущие ошибки).
Balance Low (на CEX кончились USDT для хеджа).

- 📊 Volume & Profit Distribution (Гистограммы)
Средние значения (Avg slippage (net/promise, legacy), Avg Profit) лгут.
Пример: У нас 100 сделок с профитом $1 и одна с убытком -$100. Средний профит около нуля, но по факту — катастрофа.
Что добавить: Гистограмму распределения профита.
Ось X: PnL (от -$10 до +$10).
Ось Y: Количество ордеров.
Value: Ты сразу увидишь "толстый хвост" убыточных сделок слева.

- 📉 Balance Tracking (Учет остатков)
Мы видим потоки (ордера), но не видим запасы (балансы).
Проблема: Ордера могут фейлиться не из-за цены, а потому что на Binance не хватило маржи.
Что добавить: Виджет "CEX Balances".
График: Total USDT across venues.
Таблица: Binance: $5000, Gate: $200 (Low!).
Источник данных: Таблица balances в the_one_core

## Известные баги

- *(актуальные баги ведём в `docs/DEV_JOURNAL.md`; этот раздел оставляем как краткий список, если нужно зафиксировать продуктовые ограничения)*

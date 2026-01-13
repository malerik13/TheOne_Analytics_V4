# Product Requirements Document (PRD): TheOne Solver Analytics Suite

**Version:** 4.6 (Final Gold)
**Status:** Implementation Ready / Post-Release Support
**Owner:** Yaroslav (QA Lead)

---

## 1. Goal & Business Value
Создать профессиональный инструмент для **Data-Driven настройки комиссий (Fee Configuration)** и контроля качества исполнения ордеров.

**Главный сценарий (Fee Fine-Tuning):**
1.  **Анализ Net Profit:**
    * *Profit < 0:* Газ съедает прибыль -> **Поднять Min Fee**.
    * *Profit >> 0 (Сверхприбыль):* Мы неконкурентны -> **Снизить Fee** для роста объема.
2.  **Анализ качества (Execution Quality):**
    * Если `Net Profit` хороший, но `Neg Rate` высокий -> Значит, мы зарабатываем, но обманываем ожидания юзера (Slippage). Это риск оттока.

---

## 2. Infrastructure & Tech Stack
* **Frontend:** React + Vite + Tailwind CSS (Port `5173`).
* **Backend:** Python (FastAPI) (Port `8002`).
* **Core:** Golang (Matcher/Risk), Redpanda (Events), Centrifugo (WebSockets).
* **Timezone:** UTC (хранение и API), Local (отображение в UI).

---

## 3. CRITICAL DATA ARCHITECTURE (The "Hybrid" Logic)
**⚠️ FATAL WARNING:** Игнорирование этого раздела ведет к потере 30% данных (Single-Hop).

### 3.1 Linkage Strategy (Гибридный JOIN)
* **Multi-Hop:** `enriched_quote_logs.group_order_id` == `orders.group_id` (если `group_id != 0`).
* **Single-Hop:** `enriched_quote_logs.group_order_id` == `orders.id` (если `group_id == 0`).

**SQL Pattern:**
```sql
LEFT JOIN orders o ON (
    (o.group_id != 0 AND o.group_id = eql.group_order_id) OR
    (o.group_id = 0 AND o.id = eql.group_order_id)
)
3.2 Status Filtering
Учитываем ВСЕ деньги, включая частичное исполнение.

Filter: WHERE status_id IN (5, 6)

5: PARTIAL_FILLED (Считаем пропорционально через Filled Ratio).

6: FILLED (Полное исполнение).

4. Метрики и Формулы (Strict Math)
4.1 Net Profit (Чистая прибыль) — Primary Metric
Деньги, оставшиеся в системе после выплат юзеру и валидаторам.

Formula: (Exec_Out_USD - (User_Promise_USD * Filled_Ratio)) - Network_Fee_USD

Data Sources:

Exec_Out_USD: orders.filled_value_usd (Источник: Core DB).

User_Promise_USD: quote_log_data->>'hr_amount_out', конвертированное в USD.

Filled_Ratio: (spend - unfilled) / spend (Диапазон [0, 1]).

Network_Fee_USD: orders.network_fee_usd.

UI: Подсветка: < 0 (Red), > 0 (Green).

4.2 Качество исполнения (Slippage/Miss)
Оценка "честности" рынка. Отклонение факта от эстимейта.

Exec Out (Fact Logic):

Если side_id = 2 (BID): берем filled_amount.

Если side_id = 1 (ASK): берем filled_value.

Neg Rate (Negative Execution Rate):

Процент ордеров, где факт хуже эстимейта более чем на 0.01% (порог шума).

WHERE (Fact - Est)/Est < -0.0001

Miss W-Mean: Средневзвешенное отклонение (вес = объем ордера в $).

Gap: Абсолютная разница (Target_Est - Exec_Out). Полезна для понимания потерь в деньгах.

4.3 P90 Latency (Скорость)
90-й перцентиль разницы closed_at - created_at из таблицы orders.

SLA: > 15,000 ms — критическая аномалия (Red Alert).

5. Dashboard Structure (UI/UX)
5.1 Page: Overview (Main)
Controls: Date Picker (UTC), Compare Mode (A vs B), Venue Filter.

KPI Header: Total Vol, Net Profit (с дельтой), Avg Latency, Status Split.

Pairs Grid:

Колонки: Pair, Vol, Net Profit (Color coded), Miss W-Mean, Latency P90, Orders (M/L).

Whale Alert (🐋): Бейдж, если 1 ордер составляет > 30% объема пары (предупреждает об искажении средних).

5.2 Page: Pair Details
Список всех ордеров выбранной пары.

Columns: ID, Time, Venue, Est/Fact/Unfilled (в одной ячейке), Gap (абсолют), Miss %, Latency.

5.3 Page: Order Details (Deep Dive)
Visual Route: Граф пути (например, SOL --(Bybit)--> USDC).

Timeline: Этапы Created -> Route Found -> Signed -> OnChain -> Closed.

Financial Card: Сравнение Raw Est -> Target Est -> Actual Out -> Net Profit.

Matches Table: Детализация из таблицы matches (цена, venue).

5.4 Page: Outliers (Anomalies)
Список "проблемных" ордеров:

Miss % > 1%

Latency > 15s

Net Profit < 0

6. Technical Constraints & Data Integrity
BNB/Single-Hop: Если Profit есть, а Volume 0 — проверить логику Hybrid Join (п. 3.1).

Latency 0.0: Фильтр по статусу 5,6 гарантирует наличие closed_at.

Sources:

enriched_quote_logs — намерения и лимиты.

orders — факты исполнения и комиссии.

/docs/[META-CONST] — единственный источник ID статусов.
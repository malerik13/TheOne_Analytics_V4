# Product Requirements Document (PRD): TheOne Solver Analytics Suite (V4)

**Version:** 4.0  
**Owner:** Yaroslav (QA Lead)

## Goal
Создать аналитический дашбоард, чтобы обеспечить СЕО и аналитиков инструментом для сравнения качества исполнения ордеров (Execution Quality) солвера (TheOne) для NEAR Intense между релизами и в целом, настройки Fee-конфигов и расследования инцидентов.

---

## 1. Терминология и Формулы (Strict Math & Data Sources)
Этот раздел — «Закон». Все метрики должны считаться строго по этим правилам.

### 1.1 Источники данных
- **Таблица:** `broker_intents_ro.enriched_quote_logs` (alias: `e`)
- **Raw Estimate (Идеал):** `e.quote_log_data->>'hr_est_amount_out'`
- **Legs (Ноги):** массив `e.orders_data`
  - **Input Leg:** элемент массива, где `From = e.asset_in`
  - **Output Leg:** элемент массива, где `To = e.asset_out`

### 1.2 Расчет исполнения (Partial Fill Logic)
Система обязана учитывать частичное исполнение. Нельзя считать неиспользованные средства (Unfilled) как ошибку солвера.

1. **Spend In:** `SUM((od->>'Spend')::numeric)` (по Input Leg)
2. **Unfilled In:** `SUM((od->>'UnfilledAmount')::numeric)` (по Input Leg)
3. **Filled Ratio:** `(Spend - Unfilled) / Spend`
4. **Raw Est Filled (Скорректированный таргет):** `Raw Est × Filled Ratio`
5. **Exec Out (Факт):** `SUM(FilledAmount)` (если BID) или `FilledValue` (если ASK) по Output Leg

### 1.3 Ключевые метрики (Canonical Metrics)
- **MISS Depth (по ордеру):** `max(0, (Raw Est Filled - Exec Out) / Raw Est Filled)`
- **MISS MEAN:** обычное среднее арифметическое
- **MISS P90:** 90-й перцентиль (для настройки Fee)
- **MISS W-MEAN (Weighted):** главная метрика PnL

```
SUM(MISS × Raw Est Filled) / SUM(Raw Est Filled)
```

(Вес ордера равен его ожидаемому объему. Крупные ордера влияют сильнее.)

---

## 2. Глобальные Контролы (Global Controls)
Панель закреплена сверху.

1. **Date Picker**
   - Режим: Single / Compare
   - Compare Mode: выбор двух диапазонов: Period A (Current) vs Period B (Baseline)
2. **Venue Filter (Источник ликвидности)**
   - Кнопки: All, Binance, Bybit, Gate, Mexc
   - Логика: фильтр по Dominant Venue (источник, через который прошло >50% объема ордера)

---

## 3. Dashboard Structure (Pages)

### 3.1 Page: Overview (Главная)

**Блок А: Сводка (KPI Header)**
- Total Orders: всего ордеров за Period A
- Status Split: прогресс-бар: Filled (Зеленый) / Partial (Желтый) / Failed (Красный)
- Execution Type: Pie Chart: Limit vs Market
- 🚨 Anomalies: кнопка-счетчик (например, "Show 12 Outliers"). Ведет на страницу Outliers.

**Блок Б: Таблица Пар (Pairs Grid) — Центральный элемент**
В режиме Compare отображается динамика (изменение метрик).

| Колонка | Описание / Tooltip | Формула / Логика сравнения |
| --- | --- | --- |
| Pair | IN → OUT | Иконки ассетов. |
| Status | Только в Compare | 🟢 Improved (W-Mean упал)<br>🔴 Worsened (W-Mean вырос)<br>⚪ Stable (изменение < порога)<br>🆕 New Data |
| Orders | Кол-во ордеров |  |
| Vol ($) | Объем торгов |  |
| Neg Rate | % сделок хуже эстимейта |  |
| Miss P90 | Риск (для Fee) | Показывает значение за Period A. |
| Miss W-Mean | Качество (PnL) | В Compare режиме показывает: Value A (Delta). Пример: `0.14% (-0.38%)`. |
| Latency P90 | Скорость исполнения |  |

**UX:**
- При клике на заголовок колонки — всплывает формула.
- При клике на строку — переход в Pair Details.

### 3.2 Page: Pair Details (Расследование)
Открывается при клике на конкретную пару.

**Цель:** Понять, почему метрики ухудшились для конкретной пары.

**Таблица: Список всех ордеров пары за выбранный период**
- ID: ссылка на Order Details конкретного ордера из пары
- Time: дата создания ордера
- Venue: Dominant Venue (иконка биржи или просто надпись: Binance — желтая, Mexc — синяя, Gate — оранжевая, Bybit — красная)
- Est / Fact / Unfilled: три числа в одной ячейке (визуально разделить цветом)
- Gap: абсолютная разница
- Miss %: процент промаха (сортировка по убыванию покажет худшие сделки)
- Latency (время исполнения в ms)

### 3.3 Page: Order Details (Анатомия ордера)
Открывается при клике на ID ордера.

1. **Visual Route:** граф: `USDC --(Bybit)--> USDT --(Gate)--> ZEC`
2. **Timeline:** таймлайн событий (Created -> Route Found -> Signed -> OnChain)
3. **Financial Card:**
   - Raw Estimate (Идеал)
   - Filled Ratio (Сколько % взяли)
   - Target Estimate (Честный таргет)
   - Actual Output (Факт)
   - Result: Miss % или Surplus %
4. **Raw Logs:** JSON-вьювер для `orders_data` и `quote_log` (для дебага)

### 3.4 Page: Outliers (Аномалии)
Открывается по кнопке из KPI Header.

**Фильтры:**
- Miss > X% (по умолчанию > 5%)
- Latency > Y ms (по умолчанию > 10 сек)
- Unfilled > Z% (по умолчанию > 10%)

---

## 4. Логика Статусов (Dynamics Logic)
Как мы определяем цвет бейджика в таблице сравнения.

1. **Improved (Зеленый):** W-Mean(B) < W-Mean(A) - Threshold (стало лучше).
2. **Worsened (Красный):** W-Mean(B) > W-Mean(A) + Threshold (стало хуже).
3. **Stable (Серый):** изменение в пределах погрешности.
4. **Whale Alert (Бейдж 🐋):** если один ордер составляет > 30% всего объема пары (метрика W-Mean искажена "китом").

---

## 5. База данных

### 5.1 Broker Intents DB
- **Host:** `10.50.0.2`
- **Database:** `broker_intents`
- **User:** `broker_intents_ro`
- **Password:** `tGQ_h8cw92dACwJw`
- **Основная таблица:** `enriched_quote_logs`

### 5.2 TheOne Core DB
- **Host:** `10.50.0.2`
- **Database:** `the_one_core`
- **User:** `the_one_core_ro`
- **Password:** `fekT_GNd18Bl3a32`
- **Основные таблицы:** `orders`, `pairs`, `currencies`, `matches`, `liquidity_sources`

---

## Пример данных

### Пример данных из enriched_quote_logs
```json
[
  {
    "id": 8077,
    "asset_in": "USDC",
    "asset_out": "USDT",
    "group_order_id": 102820,
    "status": 5,
    "amount_in": "9999.99",
    "est_amount_out": "9998.981002",
    "one_amount_in": "9999.99000000",
    "one_amount_out": "10007.98999200",
    "quote_id": "",
    "quote_hash": "AL38DUqZR7cAfTFSR1X44zwbqmq8dkH5wPc4zGFgvk6r",
    "intent_hash": "G1CWwXKdP23D23LaA8Bf8mP3pMSeUWDiuN13Q8RCtHVV",
    "tx_hash": "8ym5cQQBeEEeQUF7sxtudzsoh2ie5zJnKG3q9FEhknVP",
    "quote_log_data": {
      "fee": "10008989",
      "event": {
        "data": {
          "tx_hash": "8ym5cQQBeEEeQUF7sxtudzsoh2ie5zJnKG3q9FEhknVP",
          "wait_ms": 0,
          "quote_id": "c6a139c1-2c14-45ee-9ff7-e1b0d3d71147",
          "event_type": "",
          "quote_hash": "AL38DUqZR7cAfTFSR1X44zwbqmq8dkH5wPc4zGFgvk6r",
          "intent_hash": "G1CWwXKdP23D23LaA8Bf8mP3pMSeUWDiuN13Q8RCtHVV",
          "max_wait_ms": 300,
          "min_wait_ms": 1,
          "exact_amount_in": "9999990000",
          "min_deadline_ms": 15000,
          "exact_amount_out": "",
          "protocol_fee_included": true,
          "defuse_asset_identifier_in": "nep141:sol-5ce3bf3a31af18be40ba30f721101b4341690186.omft.near",
          "defuse_asset_identifier_out": "nep141:eth-0xdac17f958d2ee523a2206206994597c13d831ec7.omft.near"
        },
        "metadata": {
          "partner_id": "router-solver",
          "traceparent": ""
        },
        "subscription": "f9dc0642-abb6-4e65-9a5a-25ee17184c15"
      },
      "hr_fee": "10.008989",
      "payload": {
        "nonce": "vGBHGTupUQ6jV40wlim6quW+Th4lj/m9IZOWVOkeUOE=",
        "intents": [
          {
            "diff": {
              "nep141:sol-5ce3bf3a31af18be40ba30f721101b4341690186.omft.near": "9999990000",
              "nep141:eth-0xdac17f958d2ee523a2206206994597c13d831ec7.omft.near": "-9998981002"
            },
            "intent": "token_diff"
          }
        ],
        "deadline": "2026-01-08T16:04:44Z",
        "signer_id": "onedevsolver.near",
        "verifying_contract": "intents.near"
      },
      "asset_in": "USDC",
      "order_id": 102820,
      "amount_in": "9999990000",
      "asset_out": "USDT",
      "timestamp": "2026-01-08T16:04:28.62452893Z",
      "amount_out": "9998981002",
      "is_internal": false,
      "estimate_res": {
        "route": [
          {
            "side": 1,
            "source": {
              "6": {
                "type": 1,
                "in_amount": "9999.99",
                "out_amount": "10008.989991",
                "network_fee_usd": "0",
                "provider_fee_usd": "0"
              }
            },
            "pair_id": 8,
            "pair_slug": "USDC/USDT",
            "dest_amount": "10008.989991",
            "dest_token_id": 1,
            "source_amount": "9999.99",
            "dest_token_slug": "tether",
            "source_token_id": 11,
            "dest_token_symbol": "USDT",
            "source_token_slug": "usd-coin",
            "source_token_symbol": "USDC"
          }
        ],
        "estimate": "10008.989991",
        "route_price": "1.0009"
      },
      "hr_amount_in": "9999.99",
      "hr_amount_out": "9998.981002",
      "swaps_request": {
        "swapRequest": [
          {
            "route": "USDC→USDT",
            "amount": "9999.99",
            "filter": [5, 6, 7, 8],
            "token_a": "USDC",
            "token_b": "USDT",
            "user_id": 385274,
            "amount_b": "10008.989991",
            "token_a_id": 11,
            "token_b_id": 1,
            "without_comp": true
          }
        ]
      },
      "est_amount_out": "10008.989991",
      "intents_status": "SUCCESS",
      "normalized_fee": "1000898900",
      "quote_response": {
        "quote_id": "c6a139c1-2c14-45ee-9ff7-e1b0d3d71147",
        "signed_data": {
          "payload": "{\"nonce\":\"vGBHGTupUQ6jV40wlim6quW+Th4lj/m9IZOWVOkeUOE=\",\"signer_id\":\"onedevsolver.near\",\"verifying_contract\":\"intents.near\",\"deadline\":\"2026-01-08T16:04:44Z\",\"intents\":[{\"intent\":\"token_diff\",\"diff\":{\"nep141:eth-0xdac17f958d2ee523a2206206994597c13d831ec7.omft.near\":\"-9998981002\",\"nep141:sol-5ce3bf3a31af18be40ba30f721101b4341690186.omft.near\":\"9999990000\"}}]}",
          "standard": "raw_ed25519",
          "signature": "ed25519:5gEht8DQhcmN34JoSYzFvp8SbLSMqx31b3uTVUG1yWT4rwsvJy2c4ivdcRims6dCnqJUjzufGRUc3fcVpiK2vqqL",
          "public_key": "ed25519:BPgYfXQxyx5XYuAdEmKBybycMRRsSAKXyFqv8FxC4Ryr"
        },
        "quote_output": {
          "amount_out": "9998981002"
        }
      },
      "send_swap_error": null,
      "hr_est_amount_out": "10008.989991",
      "internal_order_id": "nep141:sol-5ce3bf3a31af18be40ba30f721101b4341690186.omft.nearnep141:eth-0xdac17f958d2ee523a2206206994597c13d831ec7.omft.near15000"
    },
    "orders_data": [
      {
        "ID": 102820,
        "To": "USDT",
        "From": "USDC",
        "ToID": 1,
        "Spend": "9999.99000000",
        "FromID": 11,
        "UserID": 385274,
        "GroupID": 102820,
        "OrderSide": "ASK",
        "BaseSymbol": "USDC",
        "FilledPrice": "1.00080000",
        "FilledValue": "10007.98999200",
        "QuoteSymbol": "USDT",
        "FilledAmount": "9999.99000000",
        "IsProcessing": false,
        "UnfilledAmount": "0.00000000"
      }
    ],
    "created_at": "2026-01-08 16:04:33.979679 +00:00",
    "updated_at": "2026-01-08 16:04:33.979679 +00:00",
    "solver_type": 1,
    "cow_auction_id": null,
    "cow_order_uid": null
  }
]
```

### Пример данных из orders
```json
[
  {
    "id": 102820,
    "user_id": 385274,
    "client_order_id": null,
    "pair_id": 8,
    "wallet_type": 1,
    "side_id": 1,
    "type_id": 1,
    "time_in_force_id": null,
    "status_id": 5,
    "price": 1.00090000,
    "quantity": 9999.99000000,
    "filled_price": 1.00080000,
    "unfilled_amount": 0.00000000,
    "filled_amount": 9999.99000000,
    "filled_value": 10007.98999200,
    "cancelled_amount": 0.00000000,
    "created_at": "2026-01-08 16:04:30.152717 +00:00",
    "updated_at": "2026-01-08 16:04:30.664176 +00:00",
    "closed_at": "2026-01-08 16:04:30.664176 +00:00",
    "quote_quantity": 10008.98999100,
    "parent_order_id": 0,
    "group_id": 0,
    "route": "",
    "is_processing": false,
    "unprocessed_amount": 0.00000000,
    "fee": 0.00000000,
    "filled_value_usd": 9996.96208775,
    "saved_usd": 0.00000512,
    "dex_only": false,
    "network_pair_id": 0,
    "filter": "[5,6,7,8]",
    "fee_currency_id": 1,
    "network_fee_usd": 0.00000000,
    "reserved_amount": 0.00000000,
    "reserved_currency_id": 0,
    "network_fee": 0.00000000,
    "filled_amount_usd": 9997.96094791,
    "total_retries": 1,
    "is_retrying": false,
    "matches_reserve_remaining": 0.00000000
  }
]
```

### Пример данных из matches
```json
[
  {
    "id": 105706,
    "date": "2026-01-08 16:04:30.306000 +00:00",
    "pair_id": 8,
    "price": 1.0009,
    "amount": 9999.99,
    "seller_id": 385274,
    "sell_order_id": 102820,
    "seller_liquidity_type": 4,
    "seller_liquidity_source": 0,
    "buyer_id": null,
    "buy_order_id": null,
    "buyer_liquidity_type": 1,
    "buyer_liquidity_source": 6,
    "order_side_id": 1,
    "taker_price": 1.0009,
    "error_message": "",
    "error_code": "",
    "status": 3,
    "custody_wallet_id": 0,
    "tx_hash": "",
    "external_order_id": "65ac0a34-d789-46cb-a814-5cd128c57a86",
    "value": 10008.989991,
    "fill_amount": 0,
    "fill_value": 0,
    "is_reprocessing": false,
    "filled_value_usd": 0.00000000,
    "dex_only": false,
    "network_pair_id": 0,
    "filled_amount_usd": 0.00000000,
    "fee_amount": 0.00000000,
    "fee_currency_id": 0,
    "network_fee_amount": 0.00000000,
    "network_fee_currency_id": 0,
    "network_fee_usd": 0.00000000,
    "reserved_amount": 0.00000000,
    "reserved_currency_id": 0,
    "broker_match_fee_amount": 0.00000000,
    "create_at_external": "2026-01-08 16:04:30.303000 +00:00"
  },
  {
    "id": 105707,
    "date": "2026-01-08 16:04:30.562000 +00:00",
    "pair_id": 8,
    "price": 1.0009,
    "amount": 9999.99,
    "seller_id": 385274,
    "sell_order_id": 102820,
    "seller_liquidity_type": 4,
    "seller_liquidity_source": 0,
    "buyer_id": null,
    "buy_order_id": null,
    "buyer_liquidity_type": 1,
    "buyer_liquidity_source": 6,
    "order_side_id": 1,
    "taker_price": 1.0009,
    "error_message": "",
    "error_code": "",
    "status": 6,
    "custody_wallet_id": 0,
    "tx_hash": "",
    "external_order_id": "a5a25756-2ca9-44d6-a4f7-563d6cfe52c8",
    "value": 10008.989991,
    "fill_amount": 9999.99,
    "fill_value": 10007.989992,
    "is_reprocessing": false,
    "filled_value_usd": 9996.96205083,
    "dex_only": false,
    "network_pair_id": 0,
    "filled_amount_usd": 9997.96094791,
    "fee_amount": 0.00000000,
    "fee_currency_id": 1,
    "network_fee_amount": 0.00000000,
    "network_fee_currency_id": 1,
    "network_fee_usd": 0.00000000,
    "reserved_amount": 0.00000000,
    "reserved_currency_id": 0,
    "broker_match_fee_amount": 0.00000000,
    "create_at_external": "2026-01-08 16:04:30.558000 +00:00"
  }
]
```

---

## Дополнительное пояснение

### Метрики качества исполнения ордеров (TheOne Analytics V4)

**Подход к оценке качества исполнения**

Для оценки качества исполнения ордера сравниваются ожидаемый исход (эстимейт) и фактический результат (факт) по исполненной части ордера. Эстимейт берётся из поля `hr_est_amount_out` (ожидаемый объём `asset_out` на весь ордер), а факт – из поля `one_amount_out` (реально полученный объём `asset_out` на выходе). Если ордер исполнен не полностью (Partial Fill), расчёт ведётся только по исполненной части, но и ордер который исполнен полностью, тоже требует расчёта только по исполненной части:

- Доля исполнения (completion) рассчитывается как отношение исполненного входного объёма к запланированному: `completion = (Spend - UnfilledAmount) / Spend`, где Spend – планируемый объём `asset_in`, а UnfilledAmount – неисполненный остаток. Эта доля ограничивается диапазоном `[0, 1]`.
- Эстимейт по исполненной части: `est_out_filled = hr_est_amount_out * completion` – ожидаемый выходной объём с учётом фактически исполненной доли ордера.
- Фактический выход (received_out): берётся из логов исполнения. Если `asset_out` совпадает с BaseSymbol маршрута, то фактом будет FilledAmount, иначе – FilledValue. В базе `enriched_quote_logs` этот результат агрегирован в поле `one_amount_out` (фактически получено `asset_out`).

Далее вычисляется отклонение от эстимейта:

```
delta_pct = (received_out - est_out_filled) / est_out_filled * 100%
```

Это относительная разница факта и ожидания, в процентах от ожидаемого значения. На основе `delta_pct` вводится классификация качества исполнения: если отклонение незначительное (в пределах ±0,01%), результат считают «≈ равным» ожиданию. Существенно хуже эстимейта считается исполнение при `delta_pct < -0,01%`, а лучше эстимейта – при `delta_pct > +0,01%`. Таким образом, отрицательный `delta_pct` означает, что получено меньше ожидаемого (промах), положительный – получено больше ожидания (переполнение). Все метрики ниже сфокусированы на промахах (случаях хуже ожидания).

**Важно!** В расчёт метрик включаются только исполненные ордера: со статусом `5` (PARTIAL_FILLED) или `6` (FILLED). Ордера со статусами FAILED/отменён и пр. не учитываются. Также исключаются аномальные случаи: например, если `received_out <= 0` или `est_out_filled <= 0` (некорректные нулевые значения). Сильные выбросы качества (`|delta_pct| > 1%`) рекомендуется выделять отдельно как аномалии, чтобы не искажать средние показатели.

---

### Miss W-Mean (взвешенное среднее промаха)

**Определение:** Miss W-Mean — это взвешенное по объёму среднее отклонение факта от ожидания в худшую сторону, выраженное в процентах.

**Формула:** взвешенное среднее можно рассчитать как отношение суммарного недополученного выхода к суммарно ожидаемому выходу по всем ордерам с негативным отклонением.

**SQL-подход:**

```
SELECT 100 * (1 - SUM(received_out) / NULLIF(SUM(est_out_filled), 0))
       AS miss_w_mean_pct
FROM ...
WHERE status_id IN (5,6)
  AND ...
  AND received_out > 0
  AND est_out_filled > 0
  AND (received_out - est_out_filled) < 0;
```

---

### Miss P90 (90-й перцентиль промаха)

**Определение:** Miss P90 — это 90-й перцентиль величины промаха среди всех ордеров, которые исполнены хуже эстимейта.

**SQL-подход:**

```
SELECT
  PERCENTILE_CONT(0.90) WITHIN GROUP (ORDER BY ABS(delta_pct))
     AS miss_p90_pct
FROM ...
WHERE status_id IN (5,6)
  AND (received_out - est_out_filled) < 0;
```

---

### Miss Mean (средний промах)

**Определение:** Miss Mean — это среднее арифметическое величины промаха по всем ордерам, исполненным хуже эстимейта.

**SQL-подход:**

```
SELECT AVG(ABS((received_out - est_out_filled) / est_out_filled * 100))
       AS miss_mean_pct
FROM ...
WHERE status_id IN (5,6)
  AND (received_out - est_out_filled) < 0;
```

---

### Neg Rate (доля негативных исполнений)

**Определение:** Neg Rate – это процент исполненных ордеров, у которых факт оказался хуже эстимейта.

**SQL-подход:**

```
SELECT
  100.0 * SUM(CASE
                WHEN (received_out - est_out_filled) < 0
                     AND ABS((received_out - est_out_filled)/est_out_filled * 100) > 0.01
                THEN 1
                ELSE 0
              END)
    / COUNT(*) AS neg_rate_pct
FROM ...
WHERE status_id IN (5,6)
  AND ...
  AND received_out > 0
  AND est_out_filled > 0;
```
```

# [CORE] Master_System_Definition (v4.1 — Final Consolidated)

## 1. ОБЩЕЕ ОПИСАНИЕ И МОДЕЛЬ БИЗНЕСА
**TheOne** — это гибридный криптовалютный агрегатор ликвидности (CEX+DEX) и **Market Maker Solver** в экосистеме **NEAR Intents**.

* **Роль:** Система выступает как активный резолвер. Она мгновенно выплачивает пользователю активы на NEAR («Instant Credit»), принимая на себя риск последующего хеджирования на внешних площадках (CEX/DEX).
* **Принцип:** Микросервисная архитектура, управляемая событиями (event-driven) через шину **Redpanda**.

---

## 2. КЛЮЧЕВЫЕ МИКРОСЕРВИСЫ
* **Matcher (broker-matcher-prod):** Интеллектуальный центр маршрутизации. Принимает интенты, строит оптимальный путь (один или несколько шагов), формирует `match_list` и публикует события в шину данных.
* **Risk Service (broker-risk-prod):** Финальный арбитр финансовой истины. Выполняет `Pre-check` (проверка лимитов и блокировка средств) и `Final Risk` (финализация). Единственный сервис с правом изменять балансы в Ledger (`the_one_core.balances`) и фиксировать движения средств (`balance_motions`).
* **Processing Layer (CEX/DEX):** Исполнители. 
    * **CEX Processing:** Binance, Bybit, Gate, MEXC и др. Работает через адаптеры, отслеживает статусы и транслирует результаты Risk-сервису.
    * **DEX Processing:** Взаимодействие с on-chain протоколами (BSC, ETH, Tron, Solana). Формирует, подписывает и отправляет транзакции в блокчейн.

---

## 3. ЖИЗНЕННЫЙ ЦИКЛ ОПЕРАЦИИ (SOLVER FLOW)

### 3.1. Фаза 0: RFQ (Генерация котировки)
1. **Market Gross (hr_est_amount_out):** Роутер находит лучшую рыночную цену. Это «грязный» эталон для анализа качества (Fine-tuning).
2. **Fee Overlay:** Система вычитает комиссию и риск-буфер: `Market_Gross - System_Fee = User_Net`.
3. **User Net (hr_amount_out):** Финальное обещание пользователю. TTL котировки — **15,000 ms**.

### 3.2. Фаза 1: Settlement & Hedging
1. **Settlement (On-chain):** Солвер мгновенно переводит `User_Net` пользователю на NEAR из собственных балансов.
2. **Internal Hedge:** Система исполняет ордера внутри своей инфраструктуры для закрытия позиции (хеджирования). Дашборд анализирует успех этого хеджа относительно `Market_Gross`.

---

## 4. СТАНДАРТЫ ХРАНЕНИЯ И МАППИНГ ДАННЫХ

### 4.1. База `broker_intents` (Логи и Интенты)
Ключевая таблица: `public.enriched_quote_logs`.

| Параметр в коде | Путь в БД / JSON | Смысл для бизнеса |
| :--- | :--- | :--- |
| **raw_est** | `quote_log_data->>'hr_est_amount_out'` | **Market Gross.** Грязный рынок (эталон). |
| **promise** | `quote_log_data->>'hr_amount_out'` | **User Net.** Что реально выплатили на NEAR. |
| **System Fee** | `quote_log_data->>'hr_fee'` | **ЗАЛОЖЕННЫЙ ДОХОД.** Наша наценка в токене выхода. |
| **Spend** | `SUM(orders_data -> 'Spend')` | Объем входа, отправленный на биржи/пулы. |
| **Unfilled** | `SUM(orders_data -> 'UnfilledAmount')` | Возврат. То, что не смогли обменять. |
| **Exec Out** (`exec_out`) | `one_amount_out` (или `FilledAmount`) | **ФАКТ.** Итоговый результат хеджирования. |

### 4.2. База `the_one_core` (Финансовый факт)
Используется для верификации и детализации затрат. Связь через `group_id`.

| Параметр | Путь в БД / Таблица | Смысл для бизнеса |
| :--- | :--- | :--- |
| **Network Fee** | `orders.network_fee_usd` | **ЗАТРАТЫ.** Сколько отдали бирже/сети. |
| **Liquidity Src** | `matches.liquidity_source` | Площадка исполнения (Binance, Bybit и т.д.). |
| **Balances** | `public.balances` | Актуальное состояние счетов пользователей. |

---

## 5. АНАЛИТИЧЕСКИЙ ДВИЖОК (PROFIT & FINE-TUNING)

Для анализа используется пропорциональная логика (очистка от шума ликвидности):

1. **Filled Ratio:** `filled_ratio = (spend - unfilled) / spend`
2. **Target Gross (Честный рынок):** `target_gross = raw_est * filled_ratio`
3. **Target Net (Честное обещание):** `target_net = promise * filled_ratio`
4. **Miss Pct (Slippage / Accuracy):** `miss_pct = (target_gross - exec_out) / target_gross`
5. **Realized Margin (Валовая прибыль):** `realized_margin = exec_out - target_net`
6. **NET PROFIT (Чистый профит):** `net_profit = realized_margin - network_fee`

---

## 6. СЛОВАРЬ (META-CONSTANTS)
* **Liquidity Sources:** 5: BINANCE, 6: BYBIT, 7: GATE, 8: MEXC.
* **Liquidity Types:** 1: CEX, 2: DEX.
* **Motion Types:** 6: swap_initiation, 7: swap_filled, 8: swap_failed, 9: swap_cancelled, 10: swap_fee_distribution.

---

**Инструкция для ИИ-агентов:** При разработке аналитических модулей или SQL-запросов использовать данный документ как приоритетный. Все расчеты `miss_p90` и `accuracy` должны опираться на **Market Gross** (`hr_est_amount_out`) для оценки эффективности роутинга и хеджирования. Не путать `System Fee` (заложенный доход из логов) и `Network Fee` (операционный расход из базы ядер).
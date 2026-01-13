# TheOne: Architecture & Ecosystem (ARC Info)
> **Version:** 1.0 (Synthesized)
> **Sources:** Official Docs (GitBook) + Internal V4 Analytics Knowledge Base
> **Date:** 2026-01-10

---

## 1. Who is TheOne?
**TheOne** is a globally accessible **smart-routing protocol** and execution infrastructure designed to unify fragmented liquidity from CEXs, DEXs, and private pools into a single, high-frequency execution layer.

*   **Mission:** To eliminate market inefficiencies by creating a fully connected, asset-agnostic trading environment.
*   **Role:** It acts as an **Institutional-Grade Resolver (Solver)** in the modern "Intent-Centric" DeFi landscape.
*   **Key Advantage:** Unlike standard aggregators that just route to DEXs, TheOne bridges **Off-Chain (CEX)** and **On-Chain (DEX)** liquidity, offering "CEX-like execution on-chain".

---

## 2. The Concept: NEAR Intents & Resolvers

### What are Intents?
In traditional execution (Imperative), a user says: *"Swap token A for B on Uniswap v3 pool X."*
In **Intent-based execution** (Declarative), a user says: *"I have Token A, I want Token B at price X. I don't care how you do it."*

### TheOne's Role (The Solver/Relayer)
TheOne operates as a **Relayer** (or Solver) within this ecosystem (compatible with architectures like NEAR Intents).
1.  **Intent Creation:** User signs an "Intent" (e.g., Swap NEAR for USDC).
2.  **Auction/Solving:** Solvers compete to fill this intent.
3.  **Execution:** TheOne uses its aggregated liquidity to "solve" the intent, often providing a better price than any single DEX by hedging on CEXs or other private pools.
4.  **Settlement:** The user gets their funds guaranteed by the smart contract, while TheOne handles the complexity of the liquidity routing.

---

## 3. Core Architecture (How it Works)

The system is a hybrid of high-performance off-chain matching and on-chain settlement.

### 3.1 Technology Stack
*   **Execution Core:** Written in **Go** for institutional-grade low latency and high throughput.
*   **Analytics & Risk:** Python-based ecosystem (FastAPI, Pandas) for monitoring and post-trade analysis.
*   **Custody:** Ephemeral private keys (generated on-demand, never stored) protected by hardware KMS (AWS/GCP).
*   **Frontend:** React (Vite) + Telegram Mini Apps.

### 3.2 Service Topology (Internal View)
Based on V4 Analysis, the internal microservices include:
1.  **`broker-matcher`**: The core engine. Matches incoming Intents against available Liquidity (Matches).
2.  **`broker-cex-processing`**: Manages interaction with CEX APIs (Binance, OKX, etc.) to hedge execution risks.
3.  **`risk-service`**: Validates trade limits, calculating PnL, and managing user balances.
4.  **`solver-service`**: The specific logic that "bids" on external intents.
5.  **Analytics V4**: The monitoring layer (what we are building) to track `Execution Fact` vs `Quote Estimate`.

### 3.3 Database Architecture
TheOne uses a separated data model to handle high loads:

| Database | Schema | Purpose |
| :--- | :--- | :--- |
| **`broker_intents`** | `enriched_quote_logs` | Stores the **"Promise"** (Quote Estimate). Tracks what price was shown to the user (`hr_est_amount_out`). |
| **`the_one_core`** | `orders` | Stores the **"Result"**. Final fees, volume (`filled_value_usd`), and status. |
| **`the_one_core`** | `matches` | Stores **"Execution Details"**. Detailed legs of the trade (which specific query filled the order). |

---

## 4. Liquidity Sources (Where the money comes from)
TheOne is an **Aggregator of Aggregators**.

1.  **CEXs (Centralized Exchanges)**:
    *   Binance, Gate, Bybit, MEXC.
    *   *Mechanism:* TheOne holds institutional accounts and "mirrors" CEX liquidity on-chain.
2.  **DEXs (Decentralized Exchanges)**:
    *   Uniswapv2, Uniswapv3, PancakeSwap.
    *   *Mechanism:* Direct smart contract interaction.
3.  **Private Market Makers (PMM)**:
    *   Exclusive liquidity pools not visible on public books.
4.  **Internal Inventory**:
    *   Smart routing allows internal netting of orders (buying from User A to sell to User B).

---

## 5. Product Ecosystem

### 1. TheOne Swapp (B2C)
*   **Interfaces:** Web App & Telegram Mini App.
*   **Features:** Gasless swaps, cross-chain support.
*   **User Value:** "One-click" trading without worrying about bridges or gas tokens.

### 2. TheOne Relayer (B2B)
*   **Target:** Wallets, Aggregators, dApps.
*   **Function:** API integration allowing other apps to route their users' swaps through TheOne's liquidity.

### 3. ONEs (Reward System)
*   **Mechanism:** Points system for trading activity, quests, and referrals. Gamifies the trading experience.

### 4. V4 Analytics Dashboard (Internal)
# Документация продукта: TheOne Analytics Dashboard (V4)

## 1. Общее описание продукта

**TheOne Analytics Dashboard** — это инструмент для мониторинга, анализа и "fine-tuning" (тонкой настройки) системы исполнения ордеров TheOne.

**Основной бизнес-процесс:**
1.  **Solver (TheOne)**: Генерирует эстимейт (прогноз цены/количества) для пользователя.
2.  **User**: Соглашается на эстимейт.
3.  **Execution**: TheOne исполняет интенты на NEAR и далее маршрутизирует ордера через свои внутренние каналы (роуты, процессинг) на внешние площадки (CEX/DEX).

**Задачи дашборда:**
*   **Мониторинг качества**: Сравнение прогнозных значений (Estimate) с фактическим исполнением (Execution Fact).
*   **Сравнение (Compare)**: Анализ динамики показателей между двумя периодами (например, текущие 3 дня vs предыдущие 3 дня) для оценки влияния релизов или изменений рынка.
*   **Расследование (Investigation)**: Выявление аномалий и "аутлаеров" (ордеров с большим отклонением от прогноза), drill-down до конкретного ордера и его матчей.

---

## 2. Архитектура и Технологический Стек

*   **Frontend**: React + Vite + Tailwind CSS (Порт `5173`).
*   **Backend**: Python (FastAPI) (Порт `8002`).
*   **Core Logic**: Golang (ядро), Redpanda (события), Centrifugo (WebSocket).

### 2.1 Роли сервисов (из Exocortex)
*   **broker-matcher**: Принимает интенты, строит решение (маршрут), формирует `matches`.
*   **broker-cex-processing**: Получает матчи, исполняет их на CEX через коннекторы, транслирует события обратно.
*   **risk-service**: Обрабатывает события исполнения, фиксирует техническое завершение, публикует обновления для пользователя.
*   **Solver (execution-quality view)**: Контроль качества исполнения (estimate vs fact).

### 2.2 Базы данных
Система использует две PostgreSQL базы данных:
1.  **`broker_intents`**:
    *   **Назначение**: Логи котировок и интентов.
    *   **Ключевая таблица**: `public.enriched_quote_logs` — содержит JSON-данные о котировке (`quote_log_data`) и результатах исполнения (`orders_data`).
2.  **`the_one_core`**:
    *   **Назначение**: Основные данные по ордерам, исполнениям (matches) и финансовая статистика.
    *   **Ключевые таблицы**: `public.orders` (общая информация, комиссии, объемы), `public.matches` (детали исполнения на площадках).

### 2.3 Стандарты Бенчмарков (Metric Conventions)
*   **Total_exec_ms**: От `DB created_at` до `risk Event processed`.
*   **Venue_RTT_ms**: От отправки ордера на биржу (pre-send) до ответа о заполнении (fill/fail).
*   **Risk_finalize_ms**: От получения события матча риском до финализации.
*   *Примечание*: В текущей версии дашборда V4 метрика **Latency** считается упрощенно по `enriched_quote_logs` (`updated_at - created_at`), что является аппроксимацией `Total_exec_ms`.

---

## 3. Модель данных и Маппинг

### Ключевые метрики и их источники

| Метрика (UI) | Внутреннее название | Источник (Таблица.Поле) | Описание / Формула |
| :--- | :--- | :--- | :--- |
| **Order ID** | `group_order_id` / `group_id` | `enriched_quote_logs.group_order_id` <br> `orders.group_id` | Единый идентификатор группы ордеров, связывающий обе базы данных. |
| **Raw Estimate** | `raw_est` | `enriched_quote_logs.quote_log_data ->> 'hr_est_amount_out'` | "Грязный" прогноз количества токенов на выходе (до вычета внутреннего буфера). |
| **Target Estimate** | `target_est` | Вычисляемое поле | `Raw Estimate` * `Filled Ratio` (корректировка на долю заполнения, если ордер исполнен частично). |
| **Execution Fact** | `exec_out` | `enriched_quote_logs.orders_data` | Сумма реально полученных токенов (`FilledAmount` или `FilledValue` в зависимости от направления) из логов исполнения. |
| **Volume ($)** | `vol_usd` | `the_one_core.orders.filled_value_usd` | Объем исполненных ордеров в USD. |
| **Fee ($)** | `total_fees` / `fee_usd` | `the_one_core.orders.network_fee_usd` | Сетевая комиссия в USD, уплаченная при исполнении. |
| **Latency** | `latency_ms` | `enriched_quote_logs` | Разница во времени: `updated_at - created_at` (для пары - среднее значение). |

---

## 4. Интерфейс: Детальное описание

### 4.1. Главная страница: Overview Pairs Grid
Отображает список валютных пар с агрегированными метриками качества исполнения.

#### 4.1.1. Режимы работы
*   **Single**: Показывает данные за выбранный период **"Period A"**.
*   **Compare**: Показывает данные за **"Period A"** (текущий) и сравнивает их с **"Period B"** (базовый). Позволяет увидеть дельту (изменение) метрик.

#### 4.1.2. Колонки таблицы

1.  **PAIR**
    *   Торговая пара (например, `NEAR -> USDT`).
    *   Клик по паре открывает **Pair Details Page** (Drill down 1).
    *   *В режиме Compare*: Отображается статус изменения качества ("Improved", "Worsened", "Stable") на основе изменения метрики `MISS W-MEAN`.

2.  **ORDERS**
    *   Количество ордеров за период (Source: `count(*)` из `enriched_quote_logs`).

3.  **VOL ($)**
    *   Суммарный объем в долларах.
    *   **Источник**: `the_one_core.orders.filled_value_usd`.

4.  **NEG RATE** (Negative Rate)
    *   Доля ордеров, где исполнение хуже прогноза.
    *   **Формула**: `(Кол-во ордеров где Target Est > Execution Fact) / Всего ордеров`.
    *   Отображает процент "неудачных" для пользователя кейсов.

5.  **MISS P90**
    *   90-й перцентиль относительной ошибки (Slippage).
    *   **Формула**: 90-й перцентиль от `(Target Est - Execution Fact) / Target Est`.
    *   Показывает, какой проскальзывания "не превышается" в 90% случаев.

6.  **MISS W-MEAN** (Weighted Mean Miss)
    *   Средневзвешенное отклонение исполнения от прогноза.
    *   **Формула**: `SUM(Target Est - Execution Fact) / SUM(Target Est)`.
    *   Ключевая метрика для оценки общего "смещения" (bias) системы.

7.  **P90 LATENCY**
    *   Среднее время исполнения (по коду сейчас используется `AVG` time, хотя заголовок P90, стоит уточнить в коде — используется `AVG(updated_at - created_at)`).

8.  **REC. FEE** (Recommended Fee)
    *   Рекомендованная комиссия для покрытия рисков.
    *   **Формула**: `MAX(Miss P90 * 1.1, 0.05%)`. Берется 90-й перцентиль ошибки с буфером 10%.

#### 4.1.3. Функции
*   **Сортировка**: Клик по заголовку любой колонки сортирует таблицу.
*   **Экспорт**: Кнопка "Export" выгружает текущий вид таблицы в CSV.

---

### 4.2. Drill Down 1: Pair Details Page (Список ордеров)
При клике на строку пары открывается список всех ордеров по этой паре за выбранный период.

*Адрес*: `/pair/:slug` (например, `/pair/USDT-USDC`)

#### 4.2.1. Колонки таблицы

1.  **ID**
    *   `Order ID` (`group_order_id`). Ссылка ведет на **Order Details Page**.
2.  **Time**
    *   Дата и время создания ордера (`created_at`).
3.  **Venue**
    *   Площадка исполнения (например, Binance, Uniswap).
    *   **Источник**: `the_one_core.matches` (выбирается площадка с наибольшим кол-вом матчей для этого ордера).
4.  **Execution**
    *   Два значения:
        *   **Est**: `Raw Estimate` из логов.
        *   **Fact**: `Exec Out` из логов.
    *   Если Фак < Эстимейта, значение подсвечивается (цветовая индикация проблем).
5.  **Miss %**
    *   Процент проскальзывания.
    *   **Формула**: `(Target Est - Execution Fact) / Target Est`.
6.  **Fee ($)**
    *   Комиссия сети.
    *   **Источник**: `the_one_core.orders.network_fee_usd`.
    *   *(Исправление)*: Ранее бралось из поля `filled_fee_usd`, теперь исправлено на корректное `network_fee_usd`.
7.  **Latency**
    *   Время исполнения в миллисекундах (`latency_ms`).

#### 4.2.2. Фильтрация
*   Можно отфильтровать список, показав только **Anomalies** (аномалии) — ордера с `Miss % > 1%` или `Latency > 500ms`.

---

### 4.3. Drill Down 2: Order Details Page (Детальная страница)
При клике на ID ордера открывается полная карточка ордера.

*Адрес*: `/order/:id`

**Состав страницы:**
1.  **Header**: Пара, ID, статус (Filled/Failed).
2.  **KPI Cards**:
    *   `Volume Out`: Фактически получено.
    *   `Target Estimate`: Обещанно пользователю.
    *   `Slippage`: Отклонение в %.
    *   `Latency`: Время исполнения.
    *   `Fee / Margin`: Комиссия сети (USD).
3.  **Info Block**: Даты создания/обновления, Gap (абсолютная разница Est - Fact).
4.  **Timeline**: Хронология событий (Создан -> Матчи -> Завершен).
    *   Показывает каждый "Match" с указанием площадки и объема.
5.  **Matches Table**: Детальная таблица всех исполнений (матчей) из `the_one_core.matches`:
    *   Time, Venue, Price, Amount, Taker Price.
6.  **Raw JSON**: Возможность просмотреть сырой JSON (`quote_log_data`) из базы для глубокой отладки.

---

## 5. Известные особенности и планы

1.  **Bug в Compare Mode**: Замечено, что при переходе в drill-down из режима Compare список ордеров может не отображаться корректно (требует передачи параметров периода в URL).
2.  **Развитие Order Page**: Страница продолжает дорабатываться, планируется добавление визуализации графа роутинга.

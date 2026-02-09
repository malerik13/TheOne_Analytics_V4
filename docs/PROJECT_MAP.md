# TheOne Analytics — Project Map (Handoff / Onboarding)

> **Purpose:** быстрый “ментальный индекс” проекта для людей и AI‑агентов: где что лежит, как запускается, как течёт data‑flow, и где править конкретные вещи.
>
> **Source of truth:** функциональная семантика и формулы — в `docs/prd.md`. История изменений — в `docs/DEV_JOURNAL.md`.

---

## 0) One‑screen summary

- **Stack:** FastAPI (Python 3.12, Pydantic v2, psycopg2 pools) + React/Vite (Shadcn UI).
- **Data:** **Dual‑DB** (`broker_intents` + `the_one_core`) и **Split & Merge** (application‑side join, cross‑DB JOIN запрещён).
- **API v4:** `/api/v4/*` (см. таблицу эндпоинтов ниже).
- **UI:** Overview (Pairs) → Pair Details → Order Details (drill‑down) + Lost Deals (competitive intel).
- **Compare mode:** дельты считаются как **Period B − Period A** (см. `_merge_pair_metrics`).

---

## 1) Repo map (логическая структура)

> *Примечание:* пути указаны как в репозитории (по отчёту/импортам `server.*`).

```
./
  server/                       # backend (FastAPI)
    main.py                     # entrypoint: FastAPI app + /api/v4 routes
    routers/                    # optional routers (currently reports only)
      reports.py                # /api/v4/reports/*
    services/analytics.py       # SQL + агрегации + split/merge
    services/simulation.py      # simulation endpoints/services
    schemas/__init__.py         # Pydantic response models (primary)
    schemas/simulation.py       # simulation schemas
    constants.py                # thresholds, enums, flags
    database.py                 # psycopg2 pools (broker + core)
    requirements.txt

  client/                       # frontend (React/Vite)
    src/
      pages/                    # OverviewPage, PairDetailsPage, OrderDetailsPage, Orders, Settings
        analytics/              # LostDealsTab (competitive intelligence)
      components/               # PairsGrid, KpiHeader, DashboardLayout, RouteVisualizer, ui/*
      components/FacetFilter.jsx# lightweight select filter (used in Lost Deals)
      metrics/metricsConfig.js  # source of truth для display/transform/delta
      App.jsx / main.jsx
    vite.config.js
    package.json

  docs/
    prd.md
    DEV_JOURNAL.md
    [CORE]*, [META-CONST]*, [API-SPEC]*, [RULES]*

  debug_*.py, inspect_schema.py
  *.log                          # runner.log, server_start.log, uvicorn.log (исторические)
  .env / .env.txt                # ⚠️ секреты (не должны жить в репо)
```

---

## 2) Runbook (локальный запуск)

### Backend
- Зависимости: `server/requirements.txt` (FastAPI, uvicorn, psycopg2-binary, python-dotenv, pydantic).
- Ожидаемая команда (если нет другого раннера):

```bash
uvicorn server.main:app --reload --port 8002
```

- ENV (примерные имена по коду/отчёту; значения **не хранить** в репо):
  - `DB_BROKER_HOST/PORT/NAME/USER/PASS`
  - `DB_CORE_HOST/PORT/NAME/USER/PASS`

### Frontend
```bash
cd client
npm install
npm run dev
```

- API base:
  - `VITE_API_BASE` или default `http://localhost:8002`
  - proxy `/api` настроен в `vite.config.js`

---

## 3) Architecture laws (must‑not‑break)

### 3.1 Split & Merge (dual‑DB)
- **Нельзя:** SQL JOIN между таблицами разных баз.
- **Нужно:**
  1) Fetch intents из `broker_intents` (`enriched_quote_logs`)
  2) Fetch facts/cost из `the_one_core` (`orders`, `matches`)
  3) Merge в Python (по `group_order_id` ↔ `group_id`/`id`)

### 3.2 Status truth
- Для аналитики учитываем **только** статусы: `5 = Partial`, `6 = Filled` (прочие — failed/pending).

### 3.3 Timezone
- Storage/API: UTC. UI: локальное отображение (если включено в UI).

---

## 4) Backend — endpoints (API v4)

| Method | Path | Handler | Response |
|---|---|---|---|
| GET | `/api/v4/pairs` | `get_pairs` | `PairsResponse` |
| GET | `/api/v4/pairs/{pair_key}/venues` | `get_pair_venue_breakdown` | `PairVenuesResponse` |
| GET | `/api/v4/venues` | `get_venues_summary_endpoint` | `VenuesResponse` |
| GET | `/api/v4/venues/compare` | `get_venues_compare_endpoint` | `VenuesCompareResponse` |
| GET | `/api/v4/orders` | `get_orders` | `OrdersAllResponse` |
| GET | `/api/v4/orders/all` | `get_orders_all` | `OrdersAllResponse` (wrapper) |
| GET | `/api/v4/orders/{root_id}/hops` | `get_order_hops_endpoint` | `OrdersResponse` (legacy) |
| GET | `/api/v4/orders/{order_id}/matches` | `get_order_matches_endpoint` | `OrderMatchesResponse` (legacy) |
| GET | `/api/v4/orders/{order_id}` | `get_single_order_detail` | `OrderDetailResponse` |
| GET | `/api/v4/order/{order_id}` | `get_order` | `OrderDetailResponse` (alias) |
| GET | `/api/v4/lost-deals` | `get_lost_deals_endpoint` | `LostDealsResponse` |
| GET | `/api/v4/analytics/lost-deals/deep-dive` | `get_lost_deals_deep_dive_endpoint` | `LostDealsDeepDiveResponse` |
| GET | `/api/v4/debug/routes` | `debug_routes` | `list[route]` |
| GET | `/health` | `health_check` | `dict` |

**Compare delta rule:** `delta = Period B - Period A` (pairs + venues compare).

---

## 5) Frontend — pages & components

### Pages
- `OverviewPage`: грузит `/api/v4/pairs` + `/api/v4/venues*`, рисует KPI + PairsGrid + Venues Summary.
- `PairDetailsPage`: `/api/v4/orders` (пагинация + сорт) + `/api/v4/pairs/{pair}/venues`.
- `OrderDetailsPage`: `/api/v4/orders/{orderId}` (tree), карточки и матчи, `RouteVisualizer`.
- `Orders.jsx`: `/api/v4/orders` (листинг) + expand via `/api/v4/orders/{id}` tree (fallback: `/hops` + `/matches`).
- `LostDealsTab.jsx`: `/api/v4/lost-deals` (competitive intel: lost auctions, fee room drilldown).
- `Settings.jsx`: локальные настройки (localStorage).

### Components
- `PairsGrid`: таблица пар, сортировка, CSV export, фильтр аномалий.
- `KpiHeader`: KPI карточки и tooltips.
- `FacetFilter`: компактный select‑фильтр (используется в Lost Deals).
- `metrics/metricsConfig.js`: **единый** источник display/transform/delta/status.

---

## 6) Data flow (сквозные схемы)

### 6.1 Pairs overview
```
UI (OverviewPage)
  -> GET /api/v4/pairs
     -> server.main:get_pairs
        -> services.analytics:get_pairs_metrics
           -> broker_intents.enriched_quote_logs (quotes/promises)
           -> the_one_core.orders + matches (facts/fees/venues)
        -> merge + meta
  -> metricsConfig transforms
  -> PairsGrid + KPI
```

### 6.2 Venues summary / compare
```
UI (OverviewPage)
  -> GET /api/v4/venues  OR /api/v4/venues/compare
     -> services.analytics:get_venues_summary/get_venues_compare
        -> broker_intents.enriched_quote_logs (solver keys)
        -> the_one_core.orders/matches (solver-only, status 5/6)
  -> table render
```

### 6.3 Orders list + expand
```
UI (Orders.jsx)
  -> GET /api/v4/orders (pagination + filters)
     -> services.analytics:get_all_orders
        -> broker_intents.enriched_quote_logs (intent + quote metadata)
        -> the_one_core.orders + matches (facts/fees/venues, status 5/6)
  -> Expand root -> GET /api/v4/orders/{id}
     -> services.analytics:get_order_detail (tree.hops + hop_matches)
     -> legacy fallback: /orders/{id}/hops + /orders/{hop}/matches
```

### 6.4 Order details
```
UI (OrderDetailsPage)
  -> GET /api/v4/orders/{order_id}
     -> services.analytics:get_order_detail
        -> broker_intents.enriched_quote_logs (intent)
        -> the_one_core.orders + matches (execution)
     -> UI cards + RouteVisualizer
```

### 6.5 Lost Deals
```
UI (LostDealsTab)
  -> GET /api/v4/lost-deals
     -> server.main:get_lost_deals_endpoint
        -> services.analytics:get_lost_deals
           -> broker_intents.ni_tx_swap_stat (lost auctions + fee room)
           -> optional join to enriched_quote_logs (benchmarking, deep-dive)
  -> table render + filters
```

---

## 7) “Where to change what” (cheat‑sheet)

- **Метрики/агрегации (SQL + merge):** `server/services/analytics.py` (+ thresholds в `server/constants.py`).
- **Контракты ответов (Pydantic):** `server/schemas/__init__.py`.
- **Compare semantics (дельты):** `server/main.py::_merge_pair_metrics`.
- **UI transform/format/labels:** `client/src/metrics/metricsConfig.js`.
- **Колонки/сортировки/CSV:** `client/src/components/PairsGrid.jsx`.
- **Lost Deals UI:** `client/src/pages/analytics/LostDealsTab.jsx`.
- **Pair Details (orders + venues):** `client/src/pages/PairDetailsPage.jsx`.
- **Order Details UI:** `client/src/pages/OrderDetailsPage.jsx` (+ структура payload в backend).
- **Venues summary/compare:** `server/services/analytics.py` + `server/main.py` endpoints.

---

## 8) Known risks / tech debt (сигналы)

**P0 (security):**
- `.env` / `.env.txt` в репозитории — нужно убрать и ротировать секреты.
- default/hardcoded DB пароли в `server/database.py` — удалить, перевести на ENV.

**P1 (quality):**
- тестов почти нет (есть только `tests/test_orders_schema.py`) → высокий риск регрессий.
- логи ошибок подключения к БД в репо → проверить конфиги/обработку ошибок.
- возможные потери данных, если `group_order_id` предполагался numeric.
 - присутствует только `tests/test_orders_schema.py` → покрытие ограничено.

**P2 (hygiene):**
- `client/node_modules` и `client/dist` лежат в репо → убрать, настроить `.gitignore`.
- mismatch: в PRD/Rules указан React 18, в коде может быть React 19 → синхронизировать.
- дублирующий endpoint `/api/v4/order/{id}` → выбрать “канонический” и задокументировать.

---

## 9) Update protocol (как поддерживать документ живым)

Когда менять этот файл:
- добавили/переименовали эндпоинт,
- поменяли схему ответа,
- поменяли семантику метрик или compare,
- добавили новую страницу/таб/сортировки.

Мини‑правило:
- Любая функциональная смена → запись в `docs/DEV_JOURNAL.md` + (если меняется семантика) правка `docs/prd.md`.

---

## Appendix: “fast orientation” для AI‑агента

Перед любой задачей:
1) прочитать `docs/prd.md` и `docs/DEV_JOURNAL.md`
2) проверить “Split & Merge law”
3) определить: backend/ frontend/ contract/ semantics

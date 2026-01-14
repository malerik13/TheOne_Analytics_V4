from datetime import datetime
from typing import Any, Dict, List

from psycopg2.extras import RealDictCursor

from server.constants import OrderStatus, OrderType
from server.database import get_pools

VENUE_MAP = {
    1: "UNISWAP_V2",
    2: "UNISWAP_V3",
    3: "UNISWAP_V4",
    0: "UNDEFINED",
    5: "BINANCE",
    6: "BYBIT",
    7: "GATE",
    8: "MEXC",
    9: "PANCAKESWAP V2",
    10: "PANCAKESWAP V3",
}


_MARKET_ORDER_TYPE_ID = OrderType.MARKET.value
_LIMIT_ORDER_TYPE_ID = OrderType.LIMIT.value
_FILLED_ORDER_STATUS_ID = OrderStatus.FILLED.value
_PARTIAL_FILLED_ORDER_STATUS_ID = OrderStatus.PARTIAL_FILLED.value


_SQL_PAIRS_METRICS = f"""
WITH expanded AS (
    SELECT
        el.id AS log_id,
        el.group_order_id,
        el.asset_in,
        el.asset_out,
        el.status,
        el.created_at,
        el.updated_at,
        (el.quote_log_data->>'hr_est_amount_out')::numeric AS raw_est,
        (el.quote_log_data->>'hr_amount_out')::numeric AS promise,
        jsonb_array_elements(el.orders_data) AS od
    FROM public.enriched_quote_logs el
    WHERE el.created_at >= %(start)s
      AND el.created_at < %(end)s
      AND el.status IN (5, 6)
),
input_leg AS (
    SELECT
        log_id,
        group_order_id,
        asset_in,
        asset_out,
        status,
        created_at,
        updated_at,
        raw_est,
        promise,
        SUM((od->>'Spend')::numeric) AS spend,
        SUM((od->>'UnfilledAmount')::numeric) AS unfilled
    FROM expanded
    WHERE od->>'From' = asset_in
    GROUP BY log_id, group_order_id, asset_in, asset_out, status, created_at, updated_at, raw_est, promise
),
output_leg AS (
    SELECT
        log_id,
        group_order_id,
        asset_in,
        asset_out,
        SUM(
            CASE
                WHEN od->>'OrderSide' = 'BID' THEN (od->>'FilledAmount')::numeric
                ELSE (od->>'FilledValue')::numeric
            END
        ) AS exec_out
    FROM expanded
    WHERE od->>'To' = asset_out
    GROUP BY log_id, group_order_id, asset_in, asset_out
),
calc AS (
    SELECT
        i.group_order_id,
        i.asset_in,
        i.asset_out,
        i.status,
        i.created_at,
        i.updated_at,
        i.raw_est,
        i.spend,
        i.unfilled,
        o.exec_out,
        (i.spend - i.unfilled) / NULLIF(i.spend, 0) AS filled_ratio,
        i.raw_est * ((i.spend - i.unfilled) / NULLIF(i.spend, 0)) AS target_est,
        i.promise * ((i.spend - i.unfilled) / NULLIF(i.spend, 0)) AS target_net,
        (i.raw_est * ((i.spend - i.unfilled) / NULLIF(i.spend, 0)) - o.exec_out) / NULLIF(
            i.raw_est * ((i.spend - i.unfilled) / NULLIF(i.spend, 0)),
            0
        ) AS miss_pct,
        EXTRACT(EPOCH FROM (i.updated_at - i.created_at)) * 1000 AS latency_ms
    FROM input_leg i
    JOIN output_leg o
        ON o.log_id = i.log_id
)
SELECT
    c.asset_in,
    c.asset_out,
    COUNT(*) AS total_orders,
    SUM(CASE WHEN (c.target_est - c.exec_out) > 0 THEN 1 ELSE 0 END)::numeric / NULLIF(COUNT(*), 0) AS neg_rate,
    percentile_cont(0.9) WITHIN GROUP (ORDER BY (c.target_est - c.exec_out) / NULLIF(c.target_est, 0)) AS miss_p90,
    SUM(c.target_est - c.exec_out) / NULLIF(SUM(c.target_est), 0) AS miss_w_mean,
    NULL::numeric AS p90_latency,
    COALESCE(SUM(c.exec_out), 0) AS total_exec_amount,
    COALESCE(SUM(c.target_net), 0) AS total_target_net,
    0 AS market_orders,
    0 AS limit_orders,
    SUM(
        CASE
            WHEN (ABS(COALESCE(c.miss_pct, 0)) > 0.01) OR (COALESCE(c.latency_ms, 0) > 15000) THEN 1
            ELSE 0
        END
    ) AS anomaly_count
FROM calc c
WHERE c.target_est IS NOT NULL
GROUP BY c.asset_in, c.asset_out
ORDER BY total_exec_amount DESC;
"""

_SQL_PAIR_GROUPS = """
SELECT DISTINCT
    e.group_order_id,
    e.asset_in,
    e.asset_out
FROM public.enriched_quote_logs e
WHERE e.created_at >= %(start)s
  AND e.created_at < %(end)s
  AND e.status IN (5, 6)
  AND e.group_order_id IS NOT NULL;
"""

_SQL_CORE_PAIR_STATS = f"""
WITH pair_map AS (
    SELECT *
    FROM unnest(
        %(group_ids)s::bigint[],
        %(asset_ins)s::text[],
        %(asset_outs)s::text[]
    ) AS pm(group_id, asset_in, asset_out)
)
SELECT
    pm.asset_in,
    pm.asset_out,
    COALESCE(SUM(o.filled_value_usd), 0) AS volume_usd,
    COALESCE(SUM(o.network_fee_usd), 0) AS total_fees,
    COUNT(CASE WHEN o.type_id = {_MARKET_ORDER_TYPE_ID} THEN 1 END) AS market_orders,
    COUNT(CASE WHEN o.type_id = {_LIMIT_ORDER_TYPE_ID} THEN 1 END) AS limit_orders,
    percentile_cont(0.9) WITHIN GROUP (
        ORDER BY EXTRACT(EPOCH FROM (o.closed_at - o.created_at)) * 1000
    ) FILTER (
        WHERE o.status_id = {_FILLED_ORDER_STATUS_ID}
          AND o.closed_at IS NOT NULL
    ) AS p90_latency
FROM pair_map pm
LEFT JOIN public.orders o
    ON (
        (
            o.group_id != 0
            AND o.group_id = pm.group_id
        )
        OR (
            o.group_id = 0
            AND o.id = pm.group_id
        )
    )
    AND o.created_at >= %(start)s
    AND o.created_at < %(end)s
    AND o.status_id IN ({_PARTIAL_FILLED_ORDER_STATUS_ID}, {_FILLED_ORDER_STATUS_ID})
GROUP BY pm.asset_in, pm.asset_out;
"""


_SQL_ORDER_DRILLDOWN = """
WITH base AS (
    SELECT
        e.group_order_id,
        e.asset_in,
        e.asset_out,
        e.status,
        e.created_at,
        e.updated_at,
        (e.quote_log_data->>'hr_est_amount_out')::numeric AS raw_est,
        (e.quote_log_data->>'hr_amount_out')::numeric AS promise,
        e.orders_data
    FROM public.enriched_quote_logs e
    WHERE e.created_at >= %(start)s
      AND e.created_at < %(end)s
      AND e.status IN (5, 6)
      AND e.asset_in = %(asset_in)s
      AND e.asset_out = %(asset_out)s
),
expanded AS (
    SELECT
        b.group_order_id AS order_id,
        b.status,
        b.asset_in,
        b.asset_out,
        b.created_at,
        b.updated_at,
        b.raw_est,
        b.promise,
        jsonb_array_elements(b.orders_data) AS od
    FROM base b
),
input_leg AS (
    SELECT
        order_id,
        status,
        asset_in,
        asset_out,
        created_at,
        updated_at,
        raw_est,
        promise,
        SUM((od->>'Spend')::numeric) AS spend,
        SUM((od->>'UnfilledAmount')::numeric) AS unfilled
    FROM expanded
    WHERE od->>'From' = asset_in
    GROUP BY order_id, status, asset_in, asset_out, created_at, updated_at, raw_est, promise
),
output_leg AS (
    SELECT
        order_id,
        SUM(
            CASE
                WHEN od->>'OrderSide' = 'BID' THEN (od->>'FilledAmount')::numeric
                ELSE (od->>'FilledValue')::numeric
            END
        ) AS exec_out
    FROM expanded
    WHERE od->>'To' = asset_out
    GROUP BY order_id
),
calc AS (
    SELECT
        i.order_id,
        i.status,
        i.created_at,
        i.updated_at,
        i.raw_est,
        i.promise,
        i.unfilled,
        o.exec_out,
        (i.spend - i.unfilled) / NULLIF(i.spend, 0) AS filled_ratio,
        CASE
            WHEN i.promise IS NULL THEN NULL
            WHEN (i.spend - i.unfilled) IS NULL OR i.spend IS NULL OR i.spend = 0 THEN i.promise
            ELSE i.promise * ((i.spend - i.unfilled) / NULLIF(i.spend, 0))
        END AS target_est
    FROM input_leg i
    JOIN output_leg o
        ON o.order_id = i.order_id
)
SELECT
    c.order_id,
    c.status,
    c.created_at,
    c.updated_at,
    c.raw_est,
    c.exec_out,
    c.unfilled,
    c.target_est,
    (c.target_est - c.exec_out) AS gap,
    (c.target_est - c.exec_out) / NULLIF(c.target_est, 0) AS miss_pct,
    EXTRACT(EPOCH FROM (c.updated_at - c.created_at)) * 1000 AS latency_ms
FROM calc c
WHERE c.target_est IS NOT NULL
ORDER BY miss_pct DESC NULLS LAST
LIMIT 50;
"""

_SQL_ORDER_DETAIL = """
WITH base AS (
    SELECT
        el.*,
        o.id AS core_id,
        o.type_id,
        o.network_fee_usd,
        (el.quote_log_data->>'hr_est_amount_out')::numeric AS raw_est,
        jsonb_array_elements(el.orders_data) AS od
    FROM public.enriched_quote_logs el
    LEFT JOIN public.orders o ON o.group_id = el.group_order_id
    WHERE el.group_order_id = %(order_id)s
    LIMIT 1
),
input_leg AS (
    SELECT
        id,
        core_id,
        group_order_id,
        asset_in,
        asset_out,
        created_at,
        updated_at,
        raw_est,
        type_id,
        network_fee_usd,
        SUM((od->>'Spend')::numeric) AS spend,
        SUM((od->>'UnfilledAmount')::numeric) AS unfilled
    FROM base
    WHERE od->>'From' = asset_in
    GROUP BY id, group_order_id, asset_in, asset_out, created_at, updated_at, raw_est
),
output_leg AS (
    SELECT
        id,
        SUM(
            CASE
                WHEN od->>'OrderSide' = 'BID' THEN (od->>'FilledAmount')::numeric
                ELSE (od->>'FilledValue')::numeric
            END
        ) AS exec_out
    FROM base
    WHERE od->>'To' = asset_out
    GROUP BY id
)
SELECT
    b.id,
    b.group_order_id,
    b.core_id,
    b.asset_in,
    b.asset_out,
    b.status,
    b.created_at,
    b.updated_at,
    b.quote_log_data,
    i.raw_est,
    i.spend,
    i.unfilled,
    o.exec_out,
    (i.spend - i.unfilled) / NULLIF(i.spend, 0) AS filled_ratio,
    i.raw_est * ((i.spend - i.unfilled) / NULLIF(i.spend, 0)) AS target_est
FROM base b
JOIN input_leg i ON i.id = b.id
JOIN output_leg o ON o.id = b.id;
"""


# BROKER QUERY: Get user intent and promise data
_SQL_ORDER_DETAIL_BROKER = """
WITH base AS (
    SELECT
        eql.id AS log_id,
        eql.group_order_id,
        eql.asset_in,
        eql.asset_out,
        eql.status,
        eql.created_at,
        eql.updated_at,
        (eql.quote_log_data->>'hr_est_amount_out')::numeric AS user_net_promise,
        (eql.quote_log_data->>'hr_amount_out')::numeric AS hr_amount_out,
        eql.orders_data
    FROM public.enriched_quote_logs eql
    WHERE eql.group_order_id = %(order_id)s
      AND eql.status IN (5, 6)
    LIMIT 1
),
expanded AS (
    SELECT
        b.log_id,
        b.group_order_id,
        b.asset_in,
        b.asset_out,
        b.status,
        b.created_at,
        b.updated_at,
        b.user_net_promise,
        b.hr_amount_out,
        jsonb_array_elements(b.orders_data) AS od
    FROM base b
),
input_leg AS (
    SELECT
        log_id,
        group_order_id,
        asset_in,
        asset_out,
        status,
        created_at,
        updated_at,
        user_net_promise,
        hr_amount_out,
        SUM((od->>'Spend')::numeric) AS spend,
        SUM((od->>'UnfilledAmount')::numeric) AS unfilled
    FROM expanded
    WHERE od->>'From' = asset_in
    GROUP BY log_id, group_order_id, asset_in, asset_out, status, created_at, updated_at, user_net_promise, hr_amount_out
),
output_leg AS (
    SELECT
        log_id,
        SUM(
            CASE
                WHEN od->>'OrderSide' = 'BID' THEN (od->>'FilledAmount')::numeric
                ELSE (od->>'FilledValue')::numeric
            END
        ) AS exec_out
    FROM expanded
    WHERE od->>'To' = asset_out
    GROUP BY log_id
)
SELECT
    i.group_order_id AS id,
    i.asset_in || '->' || i.asset_out AS pair,
    i.status,
    i.created_at,
    i.updated_at,
    i.user_net_promise,
    i.unfilled,
    o.exec_out,
    (i.spend - i.unfilled) / NULLIF(i.spend, 0) AS filled_ratio,
    i.user_net_promise * ((i.spend - i.unfilled) / NULLIF(i.spend, 0)) AS target_promise
FROM input_leg i
JOIN output_leg o ON o.log_id = i.log_id;
"""

# CORE QUERY: Get execution facts (status, fees, value)
_SQL_CORE_ORDER_STATS = """
SELECT
    o.id,
    o.group_id,
    MAX(o.status_id) AS status_id,
    SUM(COALESCE(o.network_fee_usd, 0)) AS network_fee_usd,
    SUM(COALESCE(o.filled_value_usd, 0)) AS exec_out_usd
FROM public.orders o
WHERE (
    (o.group_id != 0 AND o.group_id = %(order_id)s)
    OR (o.group_id = 0 AND o.id = %(order_id)s)
)
AND o.status_id IN (5, 6)
GROUP BY o.id, o.group_id;
"""

_SQL_MATCHES = """
SELECT
    m.date AS created_at,
    m.buyer_liquidity_source AS liquidity_source,
    m.price AS filled_price,
    m.amount AS filled_amount,
    CASE
        WHEN m.sell_order_id = %(core_order_id)s THEN 'SELL'
        WHEN m.buy_order_id = %(core_order_id)s THEN 'BUY'
        ELSE 'UNKNOWN'
    END AS side,
    m.network_fee_usd
FROM public.matches m
WHERE m.sell_order_id = %(core_order_id)s 
   OR m.buy_order_id = %(core_order_id)s
ORDER BY m.date ASC;
"""



def get_pairs_metrics(start: datetime, end: datetime) -> List[Dict[str, Any]]:
    pools = get_pools()
    broker_pool = pools["broker_intents"]
    core_pool = pools["the_one_core"]
    broker_conn = broker_pool.getconn()
    core_conn = core_pool.getconn()
    try:
        try:
            with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(_SQL_PAIRS_METRICS, {"start": start, "end": end})
                metrics_rows = [dict(row) for row in cursor.fetchall()]

            with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(_SQL_PAIR_GROUPS, {"start": start, "end": end})
                pair_groups = cursor.fetchall()

            pair_rows = [
                row for row in pair_groups if row["group_order_id"] is not None
            ]
            group_ids = [row["group_order_id"] for row in pair_rows]
            asset_ins = [row["asset_in"] for row in pair_rows]
            asset_outs = [row["asset_out"] for row in pair_rows]

            core_stats_by_pair: Dict[tuple, Dict[str, Any]] = {}
            if group_ids:
                with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute(
                        _SQL_CORE_PAIR_STATS,
                        {
                            "start": start,
                            "end": end,
                            "group_ids": group_ids,
                            "asset_ins": asset_ins,
                            "asset_outs": asset_outs,
                        },
                    )
                    for row in cursor.fetchall():
                        key = (row["asset_in"], row["asset_out"])
                        core_stats_by_pair[key] = {
                            "volume_usd": float(row["volume_usd"] or 0),
                            "total_fees": float(row["total_fees"] or 0),
                            "market_orders": int(row["market_orders"] or 0),
                            "limit_orders": int(row["limit_orders"] or 0),
                            "p90_latency": float(row["p90_latency"])
                            if row["p90_latency"] is not None
                            else None,
                        }

            for row in metrics_rows:
                key = (row["asset_in"], row["asset_out"])
                st = core_stats_by_pair.get(
                    key,
                    {
                        "volume_usd": 0.0,
                        "total_fees": 0.0,
                        "market_orders": 0,
                        "limit_orders": 0,
                        "p90_latency": None,
                    },
                )
                row["volume_usd"] = st["volume_usd"]
                row["total_fees"] = st["total_fees"]
                row["market_orders"] = st["market_orders"]
                row["limit_orders"] = st["limit_orders"]
                row["p90_latency"] = st["p90_latency"]
                
                # Net Profit Calculation
                # Strategy: Infer price from core volume_usd / total_exec_amount
                exec_amt = float(row.get("total_exec_amount") or 0)
                if exec_amt > 0:
                    implied_price = row["volume_usd"] / exec_amt
                else:
                    implied_price = 0.0
                
                target_net_amt = float(row.get("total_target_net") or 0)
                gross_margin_amt = exec_amt - target_net_amt
                gross_margin_usd = gross_margin_amt * implied_price
                
                row["net_profit_usd"] = gross_margin_usd - row["total_fees"]

                miss_p90 = row.get("miss_p90")
                if miss_p90 is not None:
                    rec = miss_p90 * 1.1
                    row["recommended_fee"] = max(rec, 0.0005)
                else:
                    row["recommended_fee"] = None

            return metrics_rows
        except Exception:
            import traceback

            traceback.print_exc()
            raise
    finally:
        broker_pool.putconn(broker_conn)
        core_pool.putconn(core_conn)


def get_pair_orders(
    asset_in: str,
    asset_out: str,
    start: datetime,
    end: datetime,
) -> List[Dict[str, Any]]:
    pools = get_pools()
    broker_pool = pools["broker_intents"]
    core_pool = pools["the_one_core"]
    broker_conn = broker_pool.getconn()
    core_conn = core_pool.getconn()
    try:
        try:
            with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(
                    _SQL_ORDER_DRILLDOWN,
                    {
                        "start": start,
                        "end": end,
                        "asset_in": asset_in,
                        "asset_out": asset_out,
                    },
                )
                orders = [dict(row) for row in cursor.fetchall()]

            group_ids = {row["order_id"] for row in orders if row.get("order_id") is not None}
            execution_map: Dict[Any, Dict[str, Any]] = {}
            order_to_match: Dict[Any, Any] = {}
            venue_by_order: Dict[Any, Any] = {}

            if group_ids:
                with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute(
                        """
                        SELECT
                            id,
                            group_id,
                            status_id,
                            network_fee_usd,
                            filled_value_usd,
                            created_at,
                            closed_at
                        FROM public.orders
                        WHERE (
                            (group_id != 0 AND group_id = ANY(%(group_ids)s))
                            OR (group_id = 0 AND id = ANY(%(group_ids)s))
                        )
                        AND status_id IN (5, 6);
                        """,
                        {"group_ids": list(group_ids)},
                    )
                    core_rows = [dict(row) for row in cursor.fetchall()]

                for row in core_rows:
                    match_id = (
                        row["group_id"]
                        if row.get("group_id") not in (None, 0)
                        else row.get("id")
                    )
                    if match_id is None:
                        continue
                    order_to_match[row["id"]] = match_id
                    entry = execution_map.setdefault(
                        match_id,
                        {
                            "status_id": None,
                            "network_fee_usd": 0.0,
                            "exec_out_usd": 0.0,
                            "created_at": None,
                            "closed_at": None,
                        },
                    )
                    status_id = row.get("status_id")
                    if status_id is not None:
                        entry["status_id"] = (
                            status_id
                            if entry["status_id"] is None
                            else max(entry["status_id"], status_id)
                        )
                    entry["network_fee_usd"] += float(row.get("network_fee_usd") or 0)
                    entry["exec_out_usd"] += float(row.get("filled_value_usd") or 0)
                    created_at = row.get("created_at")
                    closed_at = row.get("closed_at")
                    if created_at and (
                        entry["created_at"] is None or created_at < entry["created_at"]
                    ):
                        entry["created_at"] = created_at
                    if closed_at and (
                        entry["closed_at"] is None or closed_at > entry["closed_at"]
                    ):
                        entry["closed_at"] = closed_at

                if order_to_match:
                    with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                        cursor.execute(
                            """
                            SELECT sell_order_id, buy_order_id, buyer_liquidity_source
                            FROM public.matches
                            WHERE sell_order_id = ANY(%(order_ids)s)
                               OR buy_order_id = ANY(%(order_ids)s);
                            """,
                            {"order_ids": list(order_to_match.keys())},
                        )
                        venue_counts: Dict[Any, Dict[Any, int]] = {}
                        for row in cursor.fetchall():
                            order_id = (
                                row["sell_order_id"]
                                if row["sell_order_id"] in order_to_match
                                else row["buy_order_id"]
                            )
                            match_id = order_to_match.get(order_id)
                            if match_id is None:
                                continue
                            venue_id = row.get("buyer_liquidity_source")
                            if venue_id is None:
                                continue
                            venue_counts.setdefault(match_id, {})
                            venue_counts[match_id][venue_id] = (
                                venue_counts[match_id].get(venue_id, 0) + 1
                            )
                        venue_by_order = {
                            match_id: max(counts.items(), key=lambda item: item[1])[0]
                            for match_id, counts in venue_counts.items()
                            if counts
                        }

            for row in orders:
                match_id = row.get("order_id")
                core_row = execution_map.get(match_id, {})
                row["status"] = core_row.get("status_id") or row.get("status")
                row["network_fee_usd"] = core_row.get("network_fee_usd", 0.0)
                row["exec_out_usd"] = core_row.get("exec_out_usd")
                row["fee_usd"] = row.get("network_fee_usd", 0.0)
                row["venue_id"] = VENUE_MAP.get(venue_by_order.get(match_id), "Unknown")

                created_at = core_row.get("created_at")
                closed_at = core_row.get("closed_at")
                if created_at and closed_at:
                    row["latency_ms"] = (
                        (closed_at - created_at).total_seconds() * 1000
                    )

                target_est = row.get("target_est")
                exec_out = row.get("exec_out")
                target_est_value = (
                    float(target_est) if target_est is not None else None
                )
                exec_out_value = float(exec_out) if exec_out is not None else None

                if (
                    target_est_value is not None
                    and exec_out_value is not None
                    and target_est_value != 0
                ):
                    row["gap"] = target_est_value - exec_out_value
                    row["miss_pct"] = (target_est_value - exec_out_value) / target_est_value
                else:
                    row["gap"] = None
                    row["miss_pct"] = None

                exec_out_usd_value = row.get("exec_out_usd")
                network_fee_value = row.get("network_fee_usd", 0.0)
                exec_out_usd_value = (
                    float(exec_out_usd_value)
                    if exec_out_usd_value is not None
                    else None
                )
                network_fee_value = float(network_fee_value or 0)
                if (
                    exec_out_usd_value is not None
                    and target_est_value is not None
                    and exec_out_value
                ):
                    price_ratio = exec_out_usd_value / exec_out_value
                    row["net_profit_usd"] = (
                        exec_out_usd_value
                        - (target_est_value * price_ratio)
                        - network_fee_value
                    )
                else:
                    row["net_profit_usd"] = None

            return orders
        except Exception:
            import traceback

            traceback.print_exc()
            raise
    finally:
        broker_pool.putconn(broker_conn)
        core_pool.putconn(core_conn)


def get_order_detail(order_id: int) -> Dict[str, Any]:
    pools = get_pools()
    broker_pool = pools["broker_intents"]
    core_pool = pools["the_one_core"]
    broker_conn = broker_pool.getconn()
    core_conn = core_pool.getconn()
    try:
        try:
            with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(_SQL_ORDER_DETAIL, {"order_id": order_id})
                main = cursor.fetchone()
            if not main:
                return {}

            order_metrics = {
                "gap": None,
                "miss_pct": None,
                "latency": None,
            }
            if main["target_est"] is not None:
                gap = (main["target_est"] - main["exec_out"]) if main["exec_out"] is not None else None
                miss_pct = (
                    (main["target_est"] - main["exec_out"]) / main["target_est"]
                    if main["exec_out"] is not None and main["target_est"] != 0
                    else None
                )
                order_metrics["gap"] = gap
                order_metrics["miss_pct"] = miss_pct
            if main["created_at"] and main["updated_at"]:
                order_metrics["latency"] = (main["updated_at"] - main["created_at"]).total_seconds() * 1000

            matches: List[Dict[str, Any]] = []
            core_id = None
            core_order: Dict[str, Any] = {}
            if main["group_order_id"]:
                 with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute(
                        """
                        SELECT id, type_id, network_fee_usd
                        FROM public.orders
                        WHERE group_id = %(group_id)s
                        LIMIT 1;
                        """,
                        {"group_id": main["group_order_id"]},
                    )
                    row = cursor.fetchone()
                    if row:
                        core_id = row["id"]
                        core_order = dict(row)

            if core_id:
                with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute(
                        """
                        SELECT
                            id,
                            date,
                            price,
                            amount,
                            buyer_liquidity_source,
                            seller_liquidity_source,
                            taker_price
                        FROM public.matches
                        WHERE sell_order_id = %(core_id)s OR buy_order_id = %(core_id)s
                        ORDER BY date ASC
                        """,
                        {"core_id": core_id},
                    )
                    matches = [dict(row) for row in cursor.fetchall()]
                    for m in matches:
                        venue = m.get("buyer_liquidity_source") or m.get("seller_liquidity_source")
                        m["venue"] = VENUE_MAP.get(venue, "Unknown")

            timeline = []
            if main.get("created_at"):
                timeline.append(
                    {
                        "time": main["created_at"].isoformat(),
                        "event": "Order Created",
                        "details": f"{main['asset_in']} → {main['asset_out']}",
                    }
                )
            for idx, m in enumerate(matches, start=1):
                timeline.append(
                    {
                        "time": m.get("date").isoformat() if m.get("date") else None,
                        "event": f"Match #{idx}",
                        "details": f"Venue {m.get('venue')} amount {m.get('amount')}",
                    }
                )
            if main.get("status") is not None:
                timeline.append(
                    {
                        "time": main.get("updated_at").isoformat() if main.get("updated_at") else None,
                        "event": "Finished",
                        "details": f"Status: {main['status']}",
                    }
                )

            return {
                "info": {
                    "order_id": main["group_order_id"],
                    "core_id": core_id,
                    "asset_in": main["asset_in"],
                    "asset_out": main["asset_out"],
                    "status": main["status"],
                    "created_at": main["created_at"],
                    "updated_at": main["updated_at"],
                    "filled_ratio": main["filled_ratio"],
                    "type_id": core_order.get("type_id"),
                },
                "metrics": {
                    "gap": order_metrics["gap"],
                    "miss_pct": order_metrics["miss_pct"],
                    "latency": order_metrics["latency"],
                    "exec_out": main["exec_out"],
                    "target_est": main["target_est"],
                    "fee_usd": core_order.get("network_fee_usd"),
                },
                "timeline": timeline,
                "matches": matches,
                "raw_json": main.get("quote_log_data"),
            }
        except Exception:
            import traceback

            traceback.print_exc()
            raise
    finally:
        broker_pool.putconn(broker_conn)
        core_pool.putconn(core_conn)


def get_order_detail_v2(order_id: int) -> Dict[str, Any]:
    """
    Get detailed order information with financial forensics.
    
    Uses separate queries to broker_intents and the_one_core databases,
    then combines results in Python (cross-database joins not supported).
    """
    pools = get_pools()
    broker_pool = pools["broker_intents"]
    core_pool = pools["the_one_core"]
    broker_conn = broker_pool.getconn()
    core_conn = core_pool.getconn()
    
    try:
        try:
            # Query 1: Get intent data from broker_intents
            with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(_SQL_ORDER_DETAIL_BROKER, {"order_id": order_id})
                broker_row = cursor.fetchone()
            
            if not broker_row:
                # Fallback: try to find in core orders table
                with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute(
                        """
                        SELECT id, status_id, created_at
                        FROM public.orders
                        WHERE id = %(order_id)s OR group_id = %(order_id)s
                        LIMIT 1;
                        """,
                        {"order_id": order_id}
                    )
                    fallback_row = cursor.fetchone()
                    if fallback_row:
                        return {
                            "error": "Order found in core DB but missing in enriched_quote_logs",
                            "fallback_info": {
                                "core_id": fallback_row["id"],
                                "status": fallback_row["status_id"],
                                "created_at": fallback_row["created_at"]
                            }
                        }
                return {}
            
            order_dict = dict(broker_row)

            group_ids = {order_dict.get("id")} if order_dict.get("id") is not None else set()
            execution_map: Dict[Any, Dict[str, Any]] = {}
            order_to_match: Dict[Any, Any] = {}
            if group_ids:
                with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute(
                        """
                        SELECT
                            id,
                            group_id,
                            status_id,
                            network_fee_usd,
                            filled_value_usd,
                            created_at,
                            closed_at
                        FROM public.orders
                        WHERE (
                            (group_id != 0 AND group_id = ANY(%(group_ids)s))
                            OR (group_id = 0 AND id = ANY(%(group_ids)s))
                        )
                        AND status_id IN (5, 6);
                        """,
                        {"group_ids": list(group_ids)},
                    )
                    core_rows = [dict(row) for row in cursor.fetchall()]

                for row in core_rows:
                    match_id = (
                        row["group_id"]
                        if row.get("group_id") not in (None, 0)
                        else row.get("id")
                    )
                    if match_id is None:
                        continue
                    order_to_match[row["id"]] = match_id
                    entry = execution_map.setdefault(
                        match_id,
                        {
                            "status_id": None,
                            "network_fee_usd": 0.0,
                            "exec_out_usd": 0.0,
                        },
                    )
                    status_id = row.get("status_id")
                    if status_id is not None:
                        entry["status_id"] = (
                            status_id
                            if entry["status_id"] is None
                            else max(entry["status_id"], status_id)
                        )
                    entry["network_fee_usd"] += float(row.get("network_fee_usd") or 0)
                    entry["exec_out_usd"] += float(row.get("filled_value_usd") or 0)

            core_stats = execution_map.get(order_dict.get("id"), {})

            # Query 3: Get matches from the_one_core
            matches_list = []
            if order_to_match:
                with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute(
                        """
                        SELECT
                            m.date AS created_at,
                            m.buyer_liquidity_source AS liquidity_source,
                            m.price AS filled_price,
                            m.amount AS filled_amount,
                            CASE
                                WHEN m.sell_order_id = ANY(%(order_ids)s) THEN 'SELL'
                                WHEN m.buy_order_id = ANY(%(order_ids)s) THEN 'BUY'
                                ELSE 'UNKNOWN'
                            END AS side,
                            m.network_fee_usd
                        FROM public.matches m
                        WHERE m.sell_order_id = ANY(%(order_ids)s)
                           OR m.buy_order_id = ANY(%(order_ids)s)
                        ORDER BY m.date ASC;
                        """,
                        {"order_ids": list(order_to_match.keys())},
                    )
                    matches_rows = cursor.fetchall()

                    for match in matches_rows:
                        match_dict = dict(match)
                        venue_id = match_dict.get("liquidity_source")
                        match_dict["venue"] = VENUE_MAP.get(
                            venue_id,
                            f"UNKNOWN ({venue_id})" if venue_id is not None else "UNKNOWN",
                        )
                        matches_list.append(match_dict)
            
            # Combine data and calculate net_profit_usd
            exec_out = (
                float(order_dict["exec_out"]) if order_dict.get("exec_out") else 0
            )
            target_promise = (
                float(order_dict["target_promise"])
                if order_dict.get("target_promise")
                else 0
            )
            exec_out_usd = float(core_stats.get("exec_out_usd") or 0)
            network_fee_usd = float(core_stats.get("network_fee_usd") or 0)
            
            # Calculate miss_pct and net_profit_usd
            miss_pct = None
            if target_promise and target_promise != 0:
                miss_pct = (target_promise - exec_out) / target_promise
            
            net_profit_usd = None
            if exec_out_usd and target_promise and exec_out and exec_out != 0:
                price_ratio = exec_out_usd / exec_out
                net_profit_usd = exec_out_usd - (target_promise * price_ratio) - network_fee_usd
            
            # Build response
            return {
                "order": {
                    "id": order_dict.get("id"),
                    "pair": order_dict.get("pair"),
                    "status": core_stats.get("status_id") or order_dict.get("status"),
                    "created_at": order_dict.get("created_at"),
                    "updated_at": order_dict.get("updated_at"),
                    "user_net_promise": float(order_dict["user_net_promise"])
                    if order_dict.get("user_net_promise")
                    else None,
                    "target_promise": target_promise if target_promise else None,
                    "exec_out": exec_out if exec_out else None,
                    "exec_out_usd": exec_out_usd if exec_out_usd else None,
                    "filled_ratio": float(order_dict["filled_ratio"])
                    if order_dict.get("filled_ratio")
                    else None,
                    "miss_pct": miss_pct,
                    "net_profit_usd": net_profit_usd,
                    "network_fee_usd": network_fee_usd if network_fee_usd else None,
                },
                "matches": [
                    {
                        "created_at": m.get("created_at"),
                        "venue": m.get("venue"),
                        "filled_price": float(m["filled_price"]) if m.get("filled_price") else None,
                        "filled_amount": float(m["filled_amount"]) if m.get("filled_amount") else None,
                        "side": m.get("side"),
                        "network_fee_usd": float(m["network_fee_usd"]) if m.get("network_fee_usd") else None,
                    }
                    for m in matches_list
                ]
            }
            
        except Exception:
            import traceback
            traceback.print_exc()
            raise
    finally:
        broker_pool.putconn(broker_conn)
        core_pool.putconn(core_conn)

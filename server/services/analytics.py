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
    GROUP BY order_id, asset_in, asset_out, created_at, updated_at, raw_est, promise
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
),
core_orders AS (
    SELECT
        b.group_order_id,
        MAX(o.status_id) AS status,
        SUM(o.network_fee_usd) AS network_fee_usd,
        SUM(o.filled_value_usd) AS exec_out_usd
    FROM base b
    LEFT JOIN the_one_core.public.orders o
        ON (
            (o.group_id != 0 AND o.group_id = b.group_order_id)
            OR (o.group_id = 0 AND o.id = b.group_order_id)
        )
        AND o.status_id IN (5, 6)
    GROUP BY b.group_order_id
)
SELECT
    c.order_id,
    c.created_at,
    c.raw_est,
    c.exec_out,
    c.unfilled,
    (c.target_est - c.exec_out) AS gap,
    (c.target_est - c.exec_out) / NULLIF(c.target_est, 0) AS miss_pct,
    EXTRACT(EPOCH FROM (c.updated_at - c.created_at)) * 1000 AS latency_ms,
    co.status AS status,
    COALESCE(co.network_fee_usd, 0) AS network_fee_usd,
    co.exec_out_usd AS exec_out_usd,
    CASE
        WHEN co.exec_out_usd IS NULL OR c.target_est IS NULL THEN NULL
        ELSE co.exec_out_usd
             - (c.target_est * (co.exec_out_usd / NULLIF(c.exec_out, 0)))
             - COALESCE(co.network_fee_usd, 0)
    END AS net_profit_usd
FROM calc c
LEFT JOIN core_orders co
    ON co.group_order_id = c.order_id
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

            order_ids = [row["order_id"] for row in orders if row["order_id"]]
            venue_by_order: Dict[Any, Any] = {}
            latency_source: Dict[Any, Dict[str, Any]] = {}

            if order_ids:
                with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute(
                        """
                        SELECT order_id, buyer_liquidity_source AS venue_id
                        FROM (
                            SELECT
                                sell_order_id AS order_id,
                                buyer_liquidity_source,
                                COUNT(*) AS cnt,
                                ROW_NUMBER() OVER (
                                    PARTITION BY sell_order_id
                                    ORDER BY COUNT(*) DESC
                                ) AS rn
                            FROM public.matches
                            WHERE sell_order_id = ANY(%(order_ids)s)
                            GROUP BY sell_order_id, buyer_liquidity_source
                        ) ranked
                        WHERE rn = 1;
                        """,
                        {"order_ids": order_ids},
                    )
                    venue_by_order = {
                        row["order_id"]: row["venue_id"] for row in cursor.fetchall()
                    }

                with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute(
                        """
                        SELECT id, created_at, closed_at, network_fee_usd
                        FROM public.orders
                        WHERE id = ANY(%(order_ids)s);
                        """,
                        {"order_ids": order_ids},
                    )
                    latency_source = {
                        row["id"]: {
                            "created_at": row["created_at"],
                            "closed_at": row["closed_at"],
                            "fee_usd": row.get("network_fee_usd"),
                        }
                        for row in cursor.fetchall()
                    }

            for row in orders:
                row["venue_id"] = VENUE_MAP.get(
                    venue_by_order.get(row["order_id"]), "Unknown"
                )
                core_row = latency_source.get(row["order_id"])
                if core_row and core_row["created_at"] and core_row["closed_at"]:
                    latency_ms = (core_row["closed_at"] - core_row["created_at"]).total_seconds() * 1000
                else:
                    latency_ms = None
                row["latency_ms"] = latency_ms
                if core_row and core_row.get("fee_usd") is not None:
                    row["fee_usd"] = core_row.get("fee_usd")
                    row["network_fee_usd"] = core_row.get("fee_usd")
                else:
                    row["fee_usd"] = row.get("network_fee_usd", 0.0)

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

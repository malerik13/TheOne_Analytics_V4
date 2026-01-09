from collections import defaultdict
from datetime import datetime
from typing import Any, Dict, List

from psycopg2.extras import RealDictCursor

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


_SQL_PAIRS_METRICS = """
WITH expanded AS (
    SELECT
        e.id,
        e.asset_in,
        e.asset_out,
        e.status,
        e.created_at,
        e.updated_at,
        (e.quote_log_data->>'hr_est_amount_out')::numeric AS raw_est,
        jsonb_array_elements(e.orders_data) AS od
    FROM public.enriched_quote_logs e
    WHERE e.created_at >= %(start)s
      AND e.created_at < %(end)s
      AND e.status IN (5, 6)
),
input_leg AS (
    SELECT
        id,
        asset_in,
        asset_out,
        status,
        created_at,
        updated_at,
        raw_est,
        SUM((od->>'Spend')::numeric) AS spend,
        SUM((od->>'UnfilledAmount')::numeric) AS unfilled
    FROM expanded
    WHERE od->>'From' = asset_in
    GROUP BY id, asset_in, asset_out, status, created_at, updated_at, raw_est
),
output_leg AS (
    SELECT
        id,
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
    GROUP BY id, asset_in, asset_out
),
calc AS (
    SELECT
        i.asset_in,
        i.asset_out,
        i.created_at,
        i.updated_at,
        i.raw_est,
        i.spend,
        i.unfilled,
        o.exec_out,
        (i.spend - i.unfilled) / NULLIF(i.spend, 0) AS filled_ratio,
        i.raw_est * ((i.spend - i.unfilled) / NULLIF(i.spend, 0)) AS target_est
    FROM input_leg i
    JOIN output_leg o
        ON o.id = i.id
)
SELECT
    asset_in,
    asset_out,
    COUNT(*) AS total_orders,
    SUM(CASE WHEN (target_est - exec_out) > 0 THEN 1 ELSE 0 END)::numeric / NULLIF(COUNT(*), 0) AS neg_rate,
    percentile_cont(0.9) WITHIN GROUP (ORDER BY (target_est - exec_out) / NULLIF(target_est, 0)) AS miss_p90,
    SUM(target_est - exec_out) / NULLIF(SUM(target_est), 0) AS miss_w_mean,
    AVG(EXTRACT(EPOCH FROM (updated_at - created_at)) * 1000) AS avg_latency
FROM calc
WHERE target_est IS NOT NULL
GROUP BY asset_in, asset_out
ORDER BY asset_in, asset_out;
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

_SQL_CORE_VOLUME = """
SELECT
    o.group_id,
    SUM(o.filled_value_usd) AS vol_usd
FROM public.orders o
WHERE o.created_at >= %(start)s
  AND o.created_at < %(end)s
  AND o.group_id = ANY(%(group_ids)s)
GROUP BY o.group_id;
"""


_SQL_ORDER_DRILLDOWN = """
WITH expanded AS (
    SELECT
        e.group_order_id AS order_id,
        e.asset_in,
        e.asset_out,
        e.status,
        e.created_at,
        e.updated_at,
        (e.quote_log_data->>'hr_est_amount_out')::numeric AS raw_est,
        jsonb_array_elements(e.orders_data) AS od
    FROM public.enriched_quote_logs e
    WHERE e.created_at >= %(start)s
      AND e.created_at < %(end)s
      AND e.status IN (5, 6)
      AND e.asset_in = %(asset_in)s
      AND e.asset_out = %(asset_out)s
),
input_leg AS (
    SELECT
        order_id,
        asset_in,
        asset_out,
        created_at,
        updated_at,
        raw_est,
        SUM((od->>'Spend')::numeric) AS spend,
        SUM((od->>'UnfilledAmount')::numeric) AS unfilled
    FROM expanded
    WHERE od->>'From' = asset_in
    GROUP BY order_id, asset_in, asset_out, created_at, updated_at, raw_est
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
        i.unfilled,
        o.exec_out,
        (i.spend - i.unfilled) / NULLIF(i.spend, 0) AS filled_ratio,
        i.raw_est * ((i.spend - i.unfilled) / NULLIF(i.spend, 0)) AS target_est
    FROM input_leg i
    JOIN output_leg o
        ON o.order_id = i.order_id
)
SELECT
    order_id,
    created_at,
    raw_est,
    exec_out,
    unfilled,
    (target_est - exec_out) AS gap,
    (target_est - exec_out) / NULLIF(target_est, 0) AS miss_pct,
    EXTRACT(EPOCH FROM (updated_at - created_at)) * 1000 AS latency_ms
FROM calc
WHERE target_est IS NOT NULL
ORDER BY miss_pct DESC NULLS LAST
LIMIT 50;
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

            group_ids = sorted(
                {
                    row["group_order_id"]
                    for row in pair_groups
                    if row["group_order_id"] is not None
                }
            )

            volume_by_group: Dict[int, float] = {}
            if group_ids:
                with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute(
                        _SQL_CORE_VOLUME,
                        {"start": start, "end": end, "group_ids": group_ids},
                    )
                    volume_by_group = {
                        row["group_id"]: float(row["vol_usd"] or 0)
                        for row in cursor.fetchall()
                    }

            volume_by_pair: Dict[tuple, float] = defaultdict(float)
            for row in pair_groups:
                group_id = row["group_order_id"]
                if group_id is None:
                    continue
                key = (row["asset_in"], row["asset_out"])
                volume_by_pair[key] += volume_by_group.get(group_id, 0.0)

            for row in metrics_rows:
                key = (row["asset_in"], row["asset_out"])
                row["volume_usd"] = volume_by_pair.get(key, 0.0)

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
                        SELECT id, created_at, closed_at
                        FROM public.orders
                        WHERE id = ANY(%(order_ids)s);
                        """,
                        {"order_ids": order_ids},
                    )
                    latency_source = {
                        row["id"]: {"created_at": row["created_at"], "closed_at": row["closed_at"]}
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

            return orders
        except Exception:
            import traceback

            traceback.print_exc()
            raise
    finally:
        broker_pool.putconn(broker_conn)
        core_pool.putconn(core_conn)

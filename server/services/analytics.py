import json
import math
from decimal import Decimal, InvalidOperation
from datetime import datetime
from typing import Any, Dict, List, Optional, Tuple

from psycopg2.extras import RealDictCursor

from server.constants import (
    ANOMALY_LATENCY_MS_THRESHOLD,
    ANOMALY_MISS_ABS_THRESHOLD,
    ANOMALY_NEGATIVE_PROFIT_ENABLED,
    OrderSide,
    OrderStatus,
    OrderType,
    OUR_SOLVER_ID,
)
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

MAX_ORDER_IDS = 5000
MAX_ABS_VENUE_MISS = 50.0

ORDER_VENUE_MAP = {
    5: "Binance",
    6: "Bybit",
    7: "Gate",
    8: "Mexc",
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
    COUNT(DISTINCT c.group_order_id) AS total_orders,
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
            WHEN (ABS(COALESCE(c.miss_pct, 0)) > {ANOMALY_MISS_ABS_THRESHOLD})
              OR (COALESCE(c.latency_ms, 0) > {ANOMALY_LATENCY_MS_THRESHOLD}) THEN 1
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

_SQL_PAIR_CHAINS = """
WITH pair_map AS (
    SELECT DISTINCT
        pm.asset_in,
        pm.asset_out
    FROM unnest(
        %(asset_ins)s::text[],
        %(asset_outs)s::text[]
    ) AS pm(asset_in, asset_out)
),
all_chain_pairs AS (
    SELECT
        s.asset_in,
        s.asset_out,
        s.asset_in_chain,
        s.asset_out_chain
    FROM public.ni_tx_swap_stat s
    JOIN pair_map pm
      ON pm.asset_in = s.asset_in
     AND pm.asset_out = s.asset_out
    WHERE s.asset_in IS NOT NULL
      AND s.asset_out IS NOT NULL
    GROUP BY s.asset_in, s.asset_out, s.asset_in_chain, s.asset_out_chain
),
period_counts AS (
    SELECT
        s.asset_in,
        s.asset_out,
        s.asset_in_chain,
        s.asset_out_chain,
        COUNT(*)::bigint AS chain_count
    FROM public.ni_tx_swap_stat s
    JOIN pair_map pm
      ON pm.asset_in = s.asset_in
     AND pm.asset_out = s.asset_out
    WHERE s.created_at >= %(start)s
      AND s.created_at < %(end)s
      AND s.asset_in IS NOT NULL
      AND s.asset_out IS NOT NULL
    GROUP BY s.asset_in, s.asset_out, s.asset_in_chain, s.asset_out_chain
)
SELECT
    ac.asset_in,
    ac.asset_out,
    ac.asset_in_chain,
    ac.asset_out_chain,
    COALESCE(pc.chain_count, 0) AS chain_count
FROM all_chain_pairs ac
LEFT JOIN period_counts pc
  ON pc.asset_in = ac.asset_in
 AND pc.asset_out = ac.asset_out
 AND pc.asset_in_chain IS NOT DISTINCT FROM ac.asset_in_chain
 AND pc.asset_out_chain IS NOT DISTINCT FROM ac.asset_out_chain
ORDER BY ac.asset_in, ac.asset_out, ac.asset_in_chain, ac.asset_out_chain;
"""

_SQL_LOST_DEALS_BASE = """
WITH base AS (
    SELECT
        s.tx_hash,
        s.created_at,
        s.asset_in_chain,
        s.asset_in,
        s.asset_out,
        s.asset_out_chain,
        NULLIF(s.tx_volume_usd, '')::numeric AS tx_volume_usd,
        s.maker AS winner_id,
        NULLIF(s.amount_out, '')::numeric AS winner_price,
        NULLIF(s.last_success_quot_est_amount_out, '')::numeric AS our_price,
        s.quote_list_log
    FROM public.ni_tx_swap_stat s
    WHERE s.created_at >= %(start)s
      AND s.created_at < %(end)s
      AND s.maker IS NOT NULL
      AND (
          (
              %(competitor)s IS NULL
              AND lower(s.maker) <> lower(%(our_solver_id)s)
              AND lower(s.maker) <> lower(split_part(%(our_solver_id)s, '.', 1))
          )
          OR (
              %(competitor)s IS NOT NULL
              AND lower(s.maker) = lower(%(competitor)s)
          )
      )
      AND (%(asset_in)s IS NULL OR s.asset_in = %(asset_in)s)
      AND (%(asset_out)s IS NULL OR s.asset_out = %(asset_out)s)
      AND (%(asset_in_chain)s IS NULL OR s.asset_in_chain = %(asset_in_chain)s)
      AND (%(asset_out_chain)s IS NULL OR s.asset_out_chain = %(asset_out_chain)s)
),
fee_pick AS (
    SELECT
        b.*,
        fee.original_fee
    FROM base b
    LEFT JOIN LATERAL (
        SELECT
            NULLIF(elem->>'hr_fee', '')::numeric AS original_fee
        FROM jsonb_array_elements(b.quote_list_log) elem
        WHERE COALESCE(elem->>'quote_response_error', '') = ''
        ORDER BY NULLIF(elem->>'hr_amount_out', '')::numeric DESC NULLS LAST
        LIMIT 1
    ) fee ON TRUE
),
lost_deals AS (
    SELECT
        b.tx_hash,
        b.created_at,
        b.asset_in_chain,
        b.asset_in,
        b.asset_out,
        b.asset_out_chain,
        b.tx_volume_usd,
        b.winner_id,
        b.winner_price,
        b.our_price,
        (b.winner_price - b.our_price) AS gap_abs,
        ROUND(((b.winner_price - b.our_price) / NULLIF(b.our_price, 0)) * 100.0, 3) AS gap_percent,
        b.original_fee,
        (b.original_fee - (b.winner_price - b.our_price)) AS required_fee,
        COALESCE((b.original_fee - (b.winner_price - b.our_price)) > 0, FALSE) AS is_winnable,
        (b.original_fee / NULLIF(b.our_price, 0)) * 100.0 AS original_fee_percent,
        ((b.original_fee - (b.winner_price - b.our_price)) / NULLIF(b.our_price, 0)) * 100.0 AS required_fee_percent
    FROM fee_pick b
    WHERE b.winner_price IS NOT NULL
      AND b.our_price IS NOT NULL
)
"""

_SQL_LOST_DEALS_QUERY_BASE = _SQL_LOST_DEALS_BASE + """
SELECT
    tx_hash,
    created_at,
    asset_in_chain,
    asset_in,
    asset_out,
    asset_out_chain,
    tx_volume_usd,
    winner_id,
    winner_price,
    our_price,
    gap_abs,
    gap_percent,
    original_fee,
    required_fee,
    is_winnable
FROM lost_deals
"""

_SQL_LOST_DEALS_COUNT_BASE = _SQL_LOST_DEALS_BASE + """
SELECT COUNT(*) AS total
FROM lost_deals
"""

_SQL_LOST_DEALS_SUMMARY = _SQL_LOST_DEALS_BASE + """
SELECT
    SUM(CASE WHEN gap_percent <= 2.0 THEN COALESCE(tx_volume_usd, 0) ELSE 0 END) AS total_lost_volume_usd,
    SUM(
        CASE
            WHEN gap_percent <= 2.0 AND required_fee > 0 THEN COALESCE(tx_volume_usd, 0)
            ELSE 0
        END
    ) AS winnable_volume_usd,
    COUNT(CASE WHEN gap_percent > 2.0 THEN 1 END) AS anomalies_count,
    SUM(CASE WHEN gap_percent > 2.0 THEN COALESCE(tx_volume_usd, 0) ELSE 0 END) AS anomalies_volume_usd,
    COUNT(CASE WHEN gap_percent <= 2.0 THEN 1 END) AS standard_count
FROM lost_deals
WHERE gap_percent IS NOT NULL;
"""

_SQL_FEE_ROOM_SUMMARY = _SQL_LOST_DEALS_BASE + """
SELECT
    asset_in,
    asset_out,
    ROUND((percentile_cont(0.5) WITHIN GROUP (ORDER BY gap_percent))::numeric, 3) AS median_gap_percent,
    ROUND(
        (percentile_cont(0.5) WITHIN GROUP (ORDER BY original_fee_percent)
        FILTER (WHERE original_fee_percent IS NOT NULL))::numeric,
        3
    ) AS median_original_fee_percent,
    ROUND(
        (percentile_cont(0.5) WITHIN GROUP (ORDER BY required_fee_percent)
        FILTER (WHERE required_fee_percent IS NOT NULL))::numeric,
        3
    ) AS median_required_fee_percent,
    SUM(CASE WHEN is_winnable THEN COALESCE(tx_volume_usd, 0) ELSE 0 END) AS winnable_volume_sum,
    SUM(COALESCE(tx_volume_usd, 0)) AS total_lost_volume_sum
FROM lost_deals
WHERE gap_percent IS NOT NULL
GROUP BY asset_in, asset_out;
"""

_SQL_LOST_DEALS_DEEP_DIVE_BASE = _SQL_LOST_DEALS_BASE + """
, won_swaps AS (
    SELECT DISTINCT
        s.tx_hash,
        s.asset_in,
        s.asset_out
    FROM public.ni_tx_swap_stat s
    WHERE s.created_at >= %(start)s
      AND s.created_at < %(end)s
      AND s.tx_hash IS NOT NULL
      AND s.asset_in = %(asset_in)s
      AND s.asset_out = %(asset_out)s
      AND s.asset_in_chain = %(asset_in_chain)s
      AND s.asset_out_chain = %(asset_out_chain)s
      AND lower(s.maker) IN (
          lower(%(our_solver_id)s),
          lower(split_part(%(our_solver_id)s, '.', 1))
      )
),
bench_expanded AS (
    SELECT
        el.id AS log_id,
        el.tx_hash,
        el.asset_in,
        el.asset_out,
        (el.quote_log_data->>'hr_est_amount_out')::numeric AS raw_est,
        jsonb_array_elements(el.orders_data) AS od
    FROM public.enriched_quote_logs el
    JOIN won_swaps ws
        ON ws.tx_hash = el.tx_hash
       AND ws.asset_in = el.asset_in
       AND ws.asset_out = el.asset_out
    WHERE el.created_at >= %(start)s
      AND el.created_at < %(end)s
      AND el.status IN (5, 6)
      AND el.tx_hash IS NOT NULL
),
bench_input AS (
    SELECT
        log_id,
        tx_hash,
        asset_in,
        asset_out,
        raw_est,
        SUM((od->>'Spend')::numeric) AS spend,
        SUM((od->>'UnfilledAmount')::numeric) AS unfilled
    FROM bench_expanded
    WHERE od->>'From' = asset_in
    GROUP BY log_id, tx_hash, asset_in, asset_out, raw_est
),
bench_output AS (
    SELECT
        log_id,
        tx_hash,
        asset_in,
        asset_out,
        SUM(
            CASE
                WHEN od->>'OrderSide' = 'BID' THEN (od->>'FilledAmount')::numeric
                ELSE (od->>'FilledValue')::numeric
            END
        ) AS exec_out
    FROM bench_expanded
    WHERE od->>'To' = asset_out
    GROUP BY log_id, tx_hash, asset_in, asset_out
),
bench_calc AS (
    SELECT
        i.log_id,
        i.tx_hash,
        i.raw_est,
        i.spend,
        i.unfilled,
        o.exec_out,
        (i.spend - i.unfilled) / NULLIF(i.spend, 0) AS filled_ratio,
        i.raw_est * ((i.spend - i.unfilled) / NULLIF(i.spend, 0)) AS target_est,
        (i.raw_est * ((i.spend - i.unfilled) / NULLIF(i.spend, 0)) - o.exec_out)
            / NULLIF(i.raw_est * ((i.spend - i.unfilled) / NULLIF(i.spend, 0)), 0) AS miss_pct
    FROM bench_input i
    JOIN bench_output o
        ON o.log_id = i.log_id
),
risk_profile AS (
    SELECT
        percentile_cont(0.9) WITHIN GROUP (ORDER BY miss_pct) * 100.0 AS risk_p90
    FROM bench_calc
    WHERE miss_pct IS NOT NULL
),
filtered AS (
    SELECT
        ld.*
    FROM lost_deals ld
    WHERE ld.gap_percent IS NOT NULL
      AND ld.gap_percent <= 2.0
),
bucketed AS (
    SELECT
        *,
        CASE
            WHEN tx_volume_usd >= 1000000 THEN '1m+'
            WHEN tx_volume_usd >= 100000 THEN '100k-1m'
            WHEN tx_volume_usd >= 10000 THEN '10k-100k'
            WHEN tx_volume_usd >= 1000 THEN '1k-10k'
            WHEN tx_volume_usd >= 0 THEN '0-1k'
            ELSE 'unknown'
        END AS volume_bucket
    FROM filtered
)
"""

_SQL_LOST_DEALS_ROUTES = _SQL_LOST_DEALS_BASE + """
, standard_deals AS (
    SELECT
        *
    FROM lost_deals
    WHERE gap_percent IS NOT NULL
      AND gap_percent <= 2.0
),
bucket_defs AS (
    SELECT 1 AS bucket_id, '0-1k'::text AS bucket_label
    UNION ALL SELECT 2, '1k-10k'
    UNION ALL SELECT 3, '10k-100k'
    UNION ALL SELECT 4, '100k-1m'
    UNION ALL SELECT 5, '1m+'
),
route_keys AS (
    SELECT DISTINCT
        sd.asset_in,
        sd.asset_in_chain,
        sd.asset_out,
        sd.asset_out_chain
    FROM standard_deals sd
),
route_bucket_grid AS (
    SELECT
        rk.asset_in,
        rk.asset_in_chain,
        rk.asset_out,
        rk.asset_out_chain,
        bd.bucket_id,
        bd.bucket_label
    FROM route_keys rk
    CROSS JOIN bucket_defs bd
),
deal_bucketed AS (
    SELECT
        sd.*,
        CASE
            WHEN sd.tx_volume_usd >= 1000000 THEN 5
            WHEN sd.tx_volume_usd >= 100000 THEN 4
            WHEN sd.tx_volume_usd >= 10000 THEN 3
            WHEN sd.tx_volume_usd >= 1000 THEN 2
            WHEN sd.tx_volume_usd >= 0 THEN 1
            ELSE NULL
        END AS bucket_id
    FROM standard_deals sd
),
route_agg AS (
    SELECT
        sd.asset_in,
        sd.asset_in_chain,
        sd.asset_out,
        sd.asset_out_chain,
        COUNT(*)::bigint AS deals_count,
        SUM(COALESCE(sd.tx_volume_usd, 0)) AS total_lost_vol,
        SUM(CASE WHEN sd.required_fee > 0 THEN COALESCE(sd.tx_volume_usd, 0) ELSE 0 END) AS winnable_vol,
        SUM(sd.gap_percent * COALESCE(sd.tx_volume_usd, 0))
            / NULLIF(SUM(COALESCE(sd.tx_volume_usd, 0)), 0) AS weighted_mean_gap,
        SUM(
            CASE
                WHEN sd.required_fee_percent IS NOT NULL
                    THEN sd.required_fee_percent * COALESCE(sd.tx_volume_usd, 0)
                ELSE 0
            END
        ) / NULLIF(
            SUM(
                CASE
                    WHEN sd.required_fee_percent IS NOT NULL
                        THEN COALESCE(sd.tx_volume_usd, 0)
                    ELSE 0
                END
            ),
            0
        ) AS avg_yield,
        MIN(sd.gap_percent) AS min_gap,
        MAX(sd.gap_percent) AS max_gap
    FROM standard_deals sd
    GROUP BY sd.asset_in, sd.asset_in_chain, sd.asset_out, sd.asset_out_chain
),
route_winner_raw AS (
    SELECT
        sd.asset_in,
        sd.asset_in_chain,
        sd.asset_out,
        sd.asset_out_chain,
        sd.winner_id,
        SUM(COALESCE(sd.tx_volume_usd, 0)) AS winner_vol
    FROM standard_deals sd
    GROUP BY sd.asset_in, sd.asset_in_chain, sd.asset_out, sd.asset_out_chain, sd.winner_id
),
route_winner_ranked AS (
    SELECT
        rwr.*,
        ROW_NUMBER() OVER (
            PARTITION BY rwr.asset_in, rwr.asset_in_chain, rwr.asset_out, rwr.asset_out_chain
            ORDER BY rwr.winner_vol DESC, rwr.winner_id
        ) AS rn
    FROM route_winner_raw rwr
),
bucket_agg AS (
    SELECT
        db.asset_in,
        db.asset_in_chain,
        db.asset_out,
        db.asset_out_chain,
        db.bucket_id,
        COUNT(*)::bigint AS deals_count,
        SUM(COALESCE(db.tx_volume_usd, 0)) AS total_lost_vol,
        SUM(CASE WHEN db.required_fee > 0 THEN COALESCE(db.tx_volume_usd, 0) ELSE 0 END) AS winnable_vol,
        SUM(db.gap_percent * COALESCE(db.tx_volume_usd, 0))
            / NULLIF(SUM(COALESCE(db.tx_volume_usd, 0)), 0) AS weighted_mean_gap,
        SUM(
            CASE
                WHEN db.required_fee_percent IS NOT NULL
                    THEN db.required_fee_percent * COALESCE(db.tx_volume_usd, 0)
                ELSE 0
            END
        ) / NULLIF(
            SUM(
                CASE
                    WHEN db.required_fee_percent IS NOT NULL
                        THEN COALESCE(db.tx_volume_usd, 0)
                    ELSE 0
                END
            ),
            0
        ) AS avg_yield,
        MIN(db.gap_percent) AS min_gap,
        MAX(db.gap_percent) AS max_gap
    FROM deal_bucketed db
    WHERE db.bucket_id IS NOT NULL
    GROUP BY db.asset_in, db.asset_in_chain, db.asset_out, db.asset_out_chain, db.bucket_id
),
bucket_winner_raw AS (
    SELECT
        db.asset_in,
        db.asset_in_chain,
        db.asset_out,
        db.asset_out_chain,
        db.bucket_id,
        db.winner_id,
        SUM(COALESCE(db.tx_volume_usd, 0)) AS winner_vol
    FROM deal_bucketed db
    WHERE db.bucket_id IS NOT NULL
    GROUP BY
        db.asset_in,
        db.asset_in_chain,
        db.asset_out,
        db.asset_out_chain,
        db.bucket_id,
        db.winner_id
),
bucket_winner_ranked AS (
    SELECT
        bwr.*,
        ROW_NUMBER() OVER (
            PARTITION BY
                bwr.asset_in,
                bwr.asset_in_chain,
                bwr.asset_out,
                bwr.asset_out_chain,
                bwr.bucket_id
            ORDER BY bwr.winner_vol DESC, bwr.winner_id
        ) AS rn
    FROM bucket_winner_raw bwr
),
won_swaps AS (
    SELECT DISTINCT
        s.tx_hash,
        s.asset_in,
        s.asset_in_chain,
        s.asset_out,
        s.asset_out_chain,
        NULLIF(s.tx_volume_usd, '')::numeric AS tx_volume_usd
    FROM public.ni_tx_swap_stat s
    JOIN route_keys rk
      ON rk.asset_in = s.asset_in
     AND rk.asset_out = s.asset_out
     AND rk.asset_in_chain IS NOT DISTINCT FROM s.asset_in_chain
     AND rk.asset_out_chain IS NOT DISTINCT FROM s.asset_out_chain
    WHERE s.created_at >= %(start)s
      AND s.created_at < %(end)s
      AND s.tx_hash IS NOT NULL
      AND lower(s.maker) IN (
          lower(%(our_solver_id)s),
          lower(split_part(%(our_solver_id)s, '.', 1))
      )
),
bench_expanded AS (
    SELECT
        el.id AS log_id,
        ws.asset_in,
        ws.asset_in_chain,
        ws.asset_out,
        ws.asset_out_chain,
        ws.tx_volume_usd,
        (el.quote_log_data->>'hr_est_amount_out')::numeric AS raw_est,
        jsonb_array_elements(el.orders_data) AS od
    FROM public.enriched_quote_logs el
    JOIN won_swaps ws
      ON ws.tx_hash = el.tx_hash
     AND ws.asset_in = el.asset_in
     AND ws.asset_out = el.asset_out
    WHERE el.created_at >= %(start)s
      AND el.created_at < %(end)s
      AND el.status IN (5, 6)
),
bench_input AS (
    SELECT
        log_id,
        asset_in,
        asset_in_chain,
        asset_out,
        asset_out_chain,
        tx_volume_usd,
        raw_est,
        SUM((od->>'Spend')::numeric) AS spend,
        SUM((od->>'UnfilledAmount')::numeric) AS unfilled
    FROM bench_expanded
    WHERE od->>'From' = asset_in
    GROUP BY
        log_id,
        asset_in,
        asset_in_chain,
        asset_out,
        asset_out_chain,
        tx_volume_usd,
        raw_est
),
bench_output AS (
    SELECT
        log_id,
        asset_in,
        asset_in_chain,
        asset_out,
        asset_out_chain,
        SUM(
            CASE
                WHEN od->>'OrderSide' = 'BID' THEN (od->>'FilledAmount')::numeric
                ELSE (od->>'FilledValue')::numeric
            END
        ) AS exec_out
    FROM bench_expanded
    WHERE od->>'To' = asset_out
    GROUP BY log_id, asset_in, asset_in_chain, asset_out, asset_out_chain
),
bench_calc AS (
    SELECT
        i.asset_in,
        i.asset_in_chain,
        i.asset_out,
        i.asset_out_chain,
        i.tx_volume_usd,
        (i.raw_est * ((i.spend - i.unfilled) / NULLIF(i.spend, 0)) - o.exec_out)
            / NULLIF(i.raw_est * ((i.spend - i.unfilled) / NULLIF(i.spend, 0)), 0) AS miss_pct
    FROM bench_input i
    JOIN bench_output o
      ON o.log_id = i.log_id
),
route_risk AS (
    SELECT
        bc.asset_in,
        bc.asset_in_chain,
        bc.asset_out,
        bc.asset_out_chain,
        percentile_cont(0.9) WITHIN GROUP (ORDER BY bc.miss_pct) * 100.0 AS risk_p90
    FROM bench_calc bc
    WHERE bc.miss_pct IS NOT NULL
    GROUP BY bc.asset_in, bc.asset_in_chain, bc.asset_out, bc.asset_out_chain
),
bucket_risk AS (
    SELECT
        bc.asset_in,
        bc.asset_in_chain,
        bc.asset_out,
        bc.asset_out_chain,
        CASE
            WHEN bc.tx_volume_usd >= 1000000 THEN 5
            WHEN bc.tx_volume_usd >= 100000 THEN 4
            WHEN bc.tx_volume_usd >= 10000 THEN 3
            WHEN bc.tx_volume_usd >= 1000 THEN 2
            WHEN bc.tx_volume_usd >= 0 THEN 1
            ELSE NULL
        END AS bucket_id,
        percentile_cont(0.9) WITHIN GROUP (ORDER BY bc.miss_pct) * 100.0 AS risk_p90
    FROM bench_calc bc
    WHERE bc.miss_pct IS NOT NULL
    GROUP BY
        bc.asset_in,
        bc.asset_in_chain,
        bc.asset_out,
        bc.asset_out_chain,
        CASE
            WHEN bc.tx_volume_usd >= 1000000 THEN 5
            WHEN bc.tx_volume_usd >= 100000 THEN 4
            WHEN bc.tx_volume_usd >= 10000 THEN 3
            WHEN bc.tx_volume_usd >= 1000 THEN 2
            WHEN bc.tx_volume_usd >= 0 THEN 1
            ELSE NULL
        END
)
SELECT
    (
        rbg.asset_in
        || '_' || COALESCE(rbg.asset_in_chain, 'UNKNOWN')
        || '->'
        || rbg.asset_out
        || '_' || COALESCE(rbg.asset_out_chain, 'UNKNOWN')
    ) AS route_key,
    rbg.asset_in,
    rbg.asset_in_chain,
    rbg.asset_out,
    rbg.asset_out_chain,
    ra.total_lost_vol AS route_total_lost_vol,
    ra.winnable_vol AS route_winnable_vol,
    ra.avg_yield AS route_avg_yield,
    ra.weighted_mean_gap AS route_avg_gap,
    ra.min_gap AS route_min_gap,
    ra.max_gap AS route_max_gap,
    ra.deals_count AS route_count,
    rr.risk_p90 AS route_risk_p90,
    rwr.winner_id AS route_top_winner,
    (rwr.winner_vol / NULLIF(ra.total_lost_vol, 0)) AS route_top_winner_share,
    rbg.bucket_id,
    rbg.bucket_label,
    COALESCE(ba.total_lost_vol, 0) AS bucket_total_lost_vol,
    COALESCE(ba.winnable_vol, 0) AS bucket_winnable_vol,
    ba.avg_yield AS bucket_avg_yield,
    ba.weighted_mean_gap AS bucket_avg_gap,
    ba.min_gap AS bucket_min_gap,
    ba.max_gap AS bucket_max_gap,
    COALESCE(ba.deals_count, 0) AS bucket_count,
    bwr.winner_id AS bucket_top_winner,
    (bwr.winner_vol / NULLIF(ba.total_lost_vol, 0)) AS bucket_top_winner_share,
    COALESCE(br.risk_p90, rr.risk_p90) AS bucket_risk_p90
FROM route_bucket_grid rbg
JOIN route_agg ra
  ON ra.asset_in = rbg.asset_in
 AND ra.asset_in_chain IS NOT DISTINCT FROM rbg.asset_in_chain
 AND ra.asset_out = rbg.asset_out
 AND ra.asset_out_chain IS NOT DISTINCT FROM rbg.asset_out_chain
LEFT JOIN route_winner_ranked rwr
  ON rwr.asset_in = rbg.asset_in
 AND rwr.asset_in_chain IS NOT DISTINCT FROM rbg.asset_in_chain
 AND rwr.asset_out = rbg.asset_out
 AND rwr.asset_out_chain IS NOT DISTINCT FROM rbg.asset_out_chain
 AND rwr.rn = 1
LEFT JOIN bucket_agg ba
  ON ba.asset_in = rbg.asset_in
 AND ba.asset_in_chain IS NOT DISTINCT FROM rbg.asset_in_chain
 AND ba.asset_out = rbg.asset_out
 AND ba.asset_out_chain IS NOT DISTINCT FROM rbg.asset_out_chain
 AND ba.bucket_id = rbg.bucket_id
LEFT JOIN bucket_winner_ranked bwr
  ON bwr.asset_in = rbg.asset_in
 AND bwr.asset_in_chain IS NOT DISTINCT FROM rbg.asset_in_chain
 AND bwr.asset_out = rbg.asset_out
 AND bwr.asset_out_chain IS NOT DISTINCT FROM rbg.asset_out_chain
 AND bwr.bucket_id = rbg.bucket_id
 AND bwr.rn = 1
LEFT JOIN route_risk rr
  ON rr.asset_in = rbg.asset_in
 AND rr.asset_in_chain IS NOT DISTINCT FROM rbg.asset_in_chain
 AND rr.asset_out = rbg.asset_out
 AND rr.asset_out_chain IS NOT DISTINCT FROM rbg.asset_out_chain
LEFT JOIN bucket_risk br
  ON br.asset_in = rbg.asset_in
 AND br.asset_in_chain IS NOT DISTINCT FROM rbg.asset_in_chain
 AND br.asset_out = rbg.asset_out
 AND br.asset_out_chain IS NOT DISTINCT FROM rbg.asset_out_chain
 AND br.bucket_id = rbg.bucket_id
ORDER BY
    ra.winnable_vol DESC NULLS LAST,
    route_key,
    rbg.bucket_id;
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

_SQL_CORE_PAIR_VENUE_DOMINANCE = f"""
WITH pair_map AS (
    SELECT *
    FROM unnest(
        %(group_ids)s::bigint[],
        %(asset_ins)s::text[],
        %(asset_outs)s::text[]
    ) AS pm(group_id, asset_in, asset_out)
),
order_map AS (
    SELECT
        o.id AS order_id,
        pm.asset_in,
        pm.asset_out
    FROM pair_map pm
    JOIN public.orders o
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
    WHERE o.created_at >= %(start)s
      AND o.created_at < %(end)s
      AND o.status_id IN ({_PARTIAL_FILLED_ORDER_STATUS_ID}, {_FILLED_ORDER_STATUS_ID})
),
match_links_raw AS (
    SELECT
        m.id AS match_id,
        om.asset_in,
        om.asset_out,
        NULLIF(m.buyer_liquidity_source, 0) AS venue_id,
        m.filled_value_usd,
        1 AS priority
    FROM public.matches m
    JOIN order_map om
        ON m.sell_order_id = om.order_id
    WHERE m.date >= %(start)s
      AND m.date < %(end)s
      AND m.status IN (5, 6)
    UNION ALL
    SELECT
        m.id AS match_id,
        om.asset_in,
        om.asset_out,
        NULLIF(m.seller_liquidity_source, 0) AS venue_id,
        m.filled_value_usd,
        2 AS priority
    FROM public.matches m
    JOIN order_map om
        ON m.buy_order_id = om.order_id
    WHERE m.date >= %(start)s
      AND m.date < %(end)s
      AND m.status IN (5, 6)
),
match_links AS (
    SELECT DISTINCT ON (match_id)
        match_id,
        asset_in,
        asset_out,
        venue_id,
        filled_value_usd
    FROM match_links_raw
    ORDER BY match_id, priority
),
venue_volumes AS (
    SELECT
        asset_in,
        asset_out,
        COALESCE(venue_id, 0) AS venue_id,
        SUM(COALESCE(filled_value_usd, 0)) AS venue_volume_usd
    FROM match_links
    GROUP BY asset_in, asset_out, venue_id
),
pair_totals AS (
    SELECT
        asset_in,
        asset_out,
        SUM(venue_volume_usd) AS total_match_volume_usd
    FROM venue_volumes
    GROUP BY asset_in, asset_out
),
dominant AS (
    SELECT
        asset_in,
        asset_out,
        venue_id,
        venue_volume_usd,
        ROW_NUMBER() OVER (
            PARTITION BY asset_in, asset_out
            ORDER BY venue_volume_usd DESC, venue_id
        ) AS rn
    FROM venue_volumes
)
SELECT
    pt.asset_in,
    pt.asset_out,
    pt.total_match_volume_usd,
    d.venue_id AS dominant_venue_id,
    d.venue_volume_usd AS dominant_venue_volume_usd
FROM pair_totals pt
LEFT JOIN dominant d
    ON d.asset_in = pt.asset_in
   AND d.asset_out = pt.asset_out
   AND d.rn = 1;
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
        COALESCE(
            (e.quote_log_data #>> '{estimate_res,est_amount_out}'),
            (e.quote_log_data #>> '{estimate_res,hr_est_amount_out}'),
            (e.quote_log_data #>> '{estimate_res,estimate}'),
            (e.quote_log_data->>'hr_est_amount_out')
        )::numeric AS gross_est_out,
        COALESCE(
            (e.quote_log_data->>'est_amount_out'),
            (e.quote_log_data->>'hr_amount_out')
        )::numeric AS user_est_out,
        (e.quote_log_data->>'hr_fee')::numeric AS solver_fee_out,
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
        b.gross_est_out,
        b.user_est_out,
        b.solver_fee_out,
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
        gross_est_out,
        user_est_out,
        solver_fee_out,
        SUM((od->>'Spend')::numeric) AS spend,
        SUM((od->>'UnfilledAmount')::numeric) AS unfilled
    FROM expanded
    WHERE od->>'From' = asset_in
    GROUP BY order_id, status, asset_in, asset_out, created_at, updated_at, raw_est, promise, gross_est_out, user_est_out, solver_fee_out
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
        i.gross_est_out,
        i.user_est_out,
        i.solver_fee_out,
        i.unfilled,
        o.exec_out,
        (i.spend - i.unfilled) / NULLIF(i.spend, 0) AS filled_ratio,
        CASE
            WHEN i.raw_est IS NULL THEN NULL
            WHEN (i.spend - i.unfilled) IS NULL OR i.spend IS NULL OR i.spend = 0 THEN i.raw_est
            ELSE i.raw_est * ((i.spend - i.unfilled) / NULLIF(i.spend, 0))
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
    c.gross_est_out,
    c.user_est_out,
    c.solver_fee_out,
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

_SQL_ORDER_DRILLDOWN_ALL = """
WITH base AS (
    SELECT DISTINCT ON (e.group_order_id)
        e.group_order_id::bigint AS order_id,
        e.asset_in,
        e.asset_out,
        e.status,
        e.created_at,
        e.updated_at,
        (e.quote_log_data->>'hr_est_amount_out')::numeric AS raw_est,
        (e.quote_log_data->>'hr_amount_out')::numeric AS promise,
        COALESCE(
            (e.quote_log_data #>> '{estimate_res,est_amount_out}'),
            (e.quote_log_data #>> '{estimate_res,hr_est_amount_out}'),
            (e.quote_log_data #>> '{estimate_res,estimate}'),
            (e.quote_log_data->>'hr_est_amount_out')
        )::numeric AS gross_est_out,
        COALESCE(
            (e.quote_log_data->>'est_amount_out'),
            (e.quote_log_data->>'hr_amount_out')
        )::numeric AS user_est_out,
        (e.quote_log_data->>'hr_fee')::numeric AS solver_fee_out,
        e.orders_data,
        e.quote_log_data #>> '{swaps_request,swapRequest,0,route}' AS route_str,
        CASE
            WHEN e.orders_data IS NULL OR jsonb_array_length(e.orders_data) = 0 THEN NULL
            ELSE
                (e.orders_data->0->>'From') || '->' || array_to_string(
                    ARRAY(
                        SELECT elem->>'To'
                        FROM jsonb_array_elements(e.orders_data) WITH ORDINALITY AS od(elem, ord)
                        ORDER BY ord
                    ),
                    '->'
                )
        END AS route_built,
        COALESCE(
            NULLIF(e.quote_id, ''),
            e.quote_log_data #>> '{event,data,quote_id}',
            e.quote_log_data #>> '{quote_response,quote_id}'
        ) AS quote_id,
        COALESCE(
            e.quote_log_data #>> '{event,data,tx_hash}',
            e.quote_log_data #>> '{payload,tx_hash}',
            e.quote_log_data #>> '{tx_hash}'
        ) AS tx_hash,
        COALESCE(
            e.quote_log_data #>> '{event,data,quote_hash}',
            e.quote_log_data #>> '{payload,quote_hash}',
            e.quote_log_data #>> '{quote_hash}'
        ) AS quote_hash,
        COALESCE(
            e.quote_log_data #>> '{event,data,intent_hash}',
            e.quote_log_data #>> '{payload,intent_hash}',
            e.quote_log_data #>> '{intent_hash}'
        ) AS intent_hash,
        COALESCE(
            e.quote_log_data #>> '{event,metadata,partner_id}',
            e.quote_log_data #>> '{metadata,partner_id}'
        ) AS partner_id,
        (e.quote_log_data #>> '{event,data,wait_ms}')::numeric AS wait_ms,
        e.quote_log_data #>> '{payload,deadline}' AS deadline,
        COALESCE(jsonb_array_length(e.orders_data), 0) AS hops_count,
        (COALESCE(jsonb_array_length(e.orders_data), 0) > 1) AS is_multi_hop,
        EXTRACT(EPOCH FROM (e.updated_at - e.created_at)) * 1000 AS quote_latency_ms
    FROM public.enriched_quote_logs e
    WHERE e.created_at >= %(start)s
      AND e.created_at < %(end)s
      AND e.status IN (5, 6)
      AND e.group_order_id::text ~ '^[0-9]+$'
    ORDER BY e.group_order_id, e.created_at DESC
),
expanded AS (
    SELECT
        b.order_id,
        b.status,
        b.asset_in,
        b.asset_out,
        b.created_at,
        b.updated_at,
        b.raw_est,
        b.promise,
        b.gross_est_out,
        b.user_est_out,
        b.solver_fee_out,
        b.route_str,
        b.route_built,
        b.quote_id,
        b.tx_hash,
        b.quote_hash,
        b.intent_hash,
        b.partner_id,
        b.wait_ms,
        b.deadline,
        b.hops_count,
        b.is_multi_hop,
        b.quote_latency_ms,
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
        gross_est_out,
        user_est_out,
        solver_fee_out,
        route_str,
        route_built,
        quote_id,
        tx_hash,
        quote_hash,
        intent_hash,
        partner_id,
        wait_ms,
        deadline,
        hops_count,
        is_multi_hop,
        quote_latency_ms,
        MAX(od->>'OrderSide') AS side,
        SUM((od->>'Spend')::numeric) AS spend,
        SUM((od->>'UnfilledAmount')::numeric) AS unfilled
    FROM expanded
    WHERE od->>'From' = asset_in
    GROUP BY
        order_id,
        status,
        asset_in,
        asset_out,
        created_at,
        updated_at,
        raw_est,
        promise,
        gross_est_out,
        user_est_out,
        solver_fee_out,
        route_str,
        route_built,
        quote_id,
        tx_hash,
        quote_hash,
        intent_hash,
        partner_id,
        wait_ms,
        deadline,
        hops_count,
        is_multi_hop,
        quote_latency_ms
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
        i.asset_in,
        i.asset_out,
        i.created_at,
        i.updated_at,
        i.raw_est,
        i.promise,
        i.gross_est_out,
        i.user_est_out,
        i.solver_fee_out,
        i.unfilled,
        i.route_str,
        i.route_built,
        i.quote_id,
        i.tx_hash,
        i.quote_hash,
        i.intent_hash,
        i.partner_id,
        i.wait_ms,
        i.deadline,
        i.hops_count,
        i.is_multi_hop,
        i.quote_latency_ms,
        i.side,
        CASE
            WHEN i.side = 'ASK' THEN 1
            WHEN i.side = 'BID' THEN 2
            ELSE NULL
        END AS side_id,
        o.exec_out,
        (i.spend - i.unfilled) / NULLIF(i.spend, 0) AS filled_ratio,
        CASE
            WHEN i.raw_est IS NULL THEN NULL
            WHEN (i.spend - i.unfilled) IS NULL OR i.spend IS NULL OR i.spend = 0 THEN i.raw_est
            ELSE i.raw_est * ((i.spend - i.unfilled) / NULLIF(i.spend, 0))
        END AS target_est
    FROM input_leg i
    JOIN output_leg o
        ON o.order_id = i.order_id
)
SELECT
    c.order_id,
    c.status,
    c.asset_in,
    c.asset_out,
    c.created_at,
    c.updated_at,
    c.raw_est,
    c.exec_out,
    c.gross_est_out,
    c.user_est_out,
    c.solver_fee_out,
    c.unfilled,
    c.target_est,
    (c.target_est - c.exec_out) AS gap,
    (c.target_est - c.exec_out) / NULLIF(c.target_est, 0) AS miss_pct,
    COALESCE(NULLIF(c.route_str, ''), c.route_built) AS route,
    c.side_id,
    CASE
        WHEN c.side_id = 1 THEN 'ASK'
        WHEN c.side_id = 2 THEN 'BID'
        ELSE NULL
    END AS side,
    c.quote_id,
    c.tx_hash,
    c.quote_hash,
    c.intent_hash,
    c.partner_id,
    c.wait_ms,
    c.deadline,
    c.hops_count,
    c.is_multi_hop,
    c.quote_latency_ms
FROM calc c
WHERE c.target_est IS NOT NULL;
"""

_SQL_ORDER_DRILLDOWN_ALL_BASE = _SQL_ORDER_DRILLDOWN_ALL.strip().rstrip(";")

_SQL_ORDER_IDS_PAGE = f"""
WITH drilldown AS (
{_SQL_ORDER_DRILLDOWN_ALL_BASE}
),
filtered AS (
    SELECT
        d.order_id,
        d.asset_in,
        d.asset_out,
        d.created_at,
        d.exec_out,
        d.unfilled,
        d.miss_pct,
        d.gross_est_out,
        d.user_est_out,
        d.solver_fee_out,
        (d.asset_in || '-' || d.asset_out) AS pair_label,
        CASE
            WHEN d.solver_fee_out IS NULL
                AND d.gross_est_out IS NOT NULL
                AND d.user_est_out IS NOT NULL
                THEN d.gross_est_out - d.user_est_out
            ELSE d.solver_fee_out
        END AS solver_fee_out_calc,
        CASE
            WHEN d.gross_est_out IS NOT NULL AND d.gross_est_out > 0 THEN
                (
                    CASE
                        WHEN d.solver_fee_out IS NULL
                            AND d.gross_est_out IS NOT NULL
                            AND d.user_est_out IS NOT NULL
                            THEN d.gross_est_out - d.user_est_out
                        ELSE d.solver_fee_out
                    END
                ) / d.gross_est_out * 100
            ELSE NULL
        END AS solver_fee_pct_calc
    FROM drilldown d
)
SELECT order_id
FROM filtered
WHERE (%(pair_slug_norm)s IS NULL OR lower(replace(pair_label, ' ', '')) = %(pair_slug_norm)s)
  AND (
    %(pair_like)s IS NULL
    OR lower(pair_label) LIKE %(pair_like)s
    OR lower(replace(pair_label, '-', '/')) LIKE %(pair_like)s
  )
  AND (%(min_miss)s IS NULL OR abs(miss_pct) >= %(min_miss)s)
ORDER BY __ORDER_BY__ NULLS LAST, order_id DESC
LIMIT %(limit)s
OFFSET %(offset)s;
"""

_SQL_ORDER_IDS_COUNT = f"""
WITH drilldown AS (
{_SQL_ORDER_DRILLDOWN_ALL_BASE}
),
filtered AS (
    SELECT
        d.order_id,
        d.asset_in,
        d.asset_out,
        d.miss_pct,
        (d.asset_in || '-' || d.asset_out) AS pair_label
    FROM drilldown d
)
SELECT COUNT(*) AS total_items
FROM filtered
WHERE (%(pair_slug_norm)s IS NULL OR lower(replace(pair_label, ' ', '')) = %(pair_slug_norm)s)
  AND (
    %(pair_like)s IS NULL
    OR lower(pair_label) LIKE %(pair_like)s
    OR lower(replace(pair_label, '-', '/')) LIKE %(pair_like)s
  )
  AND (%(min_miss)s IS NULL OR abs(miss_pct) >= %(min_miss)s);
"""

_SQL_ORDER_DRILLDOWN_BY_IDS_BASE = _SQL_ORDER_DRILLDOWN_ALL_BASE.replace(
    "AND e.group_order_id::text ~ '^[0-9]+$'",
    "AND e.group_order_id::text ~ '^[0-9]+$'\n"
    "      AND e.group_order_id::bigint = ANY(%(order_ids)s)",
)
_SQL_ORDER_DRILLDOWN_BY_IDS = f"""
{_SQL_ORDER_DRILLDOWN_BY_IDS_BASE}
"""

_SQL_PAIR_VENUE_BASE = """
WITH base AS (
    SELECT
        (e.group_order_id)::bigint AS group_order_id,
        e.asset_in,
        e.asset_out,
        e.status,
        e.created_at,
        e.updated_at,
        (e.quote_log_data->>'hr_est_amount_out')::numeric AS raw_est,
        e.orders_data
    FROM public.enriched_quote_logs e
    WHERE e.created_at >= %(start)s
      AND e.created_at < %(end)s
      AND e.status IN (5, 6)
      AND e.asset_in = %(asset_in)s
      AND e.asset_out = %(asset_out)s
      AND e.group_order_id::text ~ '^[0-9]+$'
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
        SUM((od->>'Spend')::numeric) AS spend,
        SUM((od->>'UnfilledAmount')::numeric) AS unfilled
    FROM expanded
    WHERE od->>'From' = asset_in
    GROUP BY order_id, status, asset_in, asset_out, created_at, updated_at, raw_est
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
        i.unfilled,
        o.exec_out,
        (i.spend - i.unfilled) / NULLIF(i.spend, 0) AS filled_ratio,
        CASE
            WHEN i.raw_est IS NULL THEN NULL
            WHEN (i.spend - i.unfilled) IS NULL OR i.spend IS NULL OR i.spend = 0 THEN i.raw_est
            ELSE i.raw_est * ((i.spend - i.unfilled) / NULLIF(i.spend, 0))
        END AS target_est
    FROM input_leg i
    JOIN output_leg o
        ON o.order_id = i.order_id
)
SELECT
    c.order_id,
    c.created_at,
    c.updated_at,
    c.exec_out,
    c.target_est,
    (c.target_est - c.exec_out) AS gap,
    (c.target_est - c.exec_out) / NULLIF(c.target_est, 0) AS miss_pct
FROM calc c
WHERE c.target_est IS NOT NULL;
"""

_SQL_PAIR_VENUE_ESTIMATES = """
WITH base AS (
    SELECT DISTINCT ON (e.group_order_id)
        e.group_order_id::bigint AS group_order_id,
        e.asset_out,
        e.orders_data,
        e.quote_log_data,
        e.created_at
    FROM public.enriched_quote_logs e
    WHERE e.group_order_id = ANY(%(group_ids)s)
      AND e.status IN (5, 6)
      AND e.group_order_id::text ~ '^[0-9]+$'
    ORDER BY e.group_order_id, e.created_at DESC
),
legs AS (
    SELECT
        b.group_order_id,
        CASE
            WHEN (od.elem->>'ID') ~ '^[0-9]+$' THEN (od.elem->>'ID')::bigint
            ELSE NULL
        END AS hop_id,
        CASE
            WHEN (od.elem->>'FromID') ~ '^[0-9]+$' THEN (od.elem->>'FromID')::bigint
            ELSE NULL
        END AS from_id,
        CASE
            WHEN (od.elem->>'ToID') ~ '^[0-9]+$' THEN (od.elem->>'ToID')::bigint
            ELSE NULL
        END AS to_id
    FROM base b
    JOIN LATERAL jsonb_array_elements(COALESCE(b.orders_data, '[]'::jsonb))
        WITH ORDINALITY AS od(elem, ord) ON TRUE
    WHERE upper(COALESCE(od.elem->>'To', '')) = upper(COALESCE(b.asset_out, ''))
),
routes AS (
    SELECT
        b.group_order_id,
        rt.elem AS route_elem
    FROM base b
    JOIN LATERAL jsonb_array_elements(
        COALESCE(b.quote_log_data #> '{estimate_res,route}', '[]'::jsonb)
    ) WITH ORDINALITY AS rt(elem, ord) ON TRUE
    WHERE upper(COALESCE(rt.elem->>'dest_token_symbol', '')) = upper(COALESCE(b.asset_out, ''))
),
joined AS (
    SELECT l.hop_id, l.from_id, l.to_id, r.route_elem
    FROM legs l
    JOIN routes r
      ON r.group_order_id = l.group_order_id
    WHERE l.hop_id IS NOT NULL
)
SELECT
    j.hop_id,
    j.from_id,
    j.to_id,
    src.key AS venue_id,
    src.value->>'in_amount' AS in_amount,
    src.value->>'out_amount' AS out_amount
FROM joined j
JOIN LATERAL jsonb_each(COALESCE(j.route_elem->'source', '{}'::jsonb)) AS src(key, value)
  ON TRUE;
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
        eql.quote_log_data,
        (eql.quote_log_data->>'hr_est_amount_out')::numeric AS user_net_promise,
        (eql.quote_log_data->>'hr_amount_out')::numeric AS hr_amount_out,
        COALESCE(
            (eql.quote_log_data #>> '{estimate_res,est_amount_out}'),
            (eql.quote_log_data #>> '{estimate_res,hr_est_amount_out}'),
            (eql.quote_log_data #>> '{estimate_res,estimate}'),
            (eql.quote_log_data->>'hr_est_amount_out')
        )::numeric AS gross_est_out,
        (eql.quote_log_data->>'est_amount_out')::numeric AS user_est_out,
        (eql.quote_log_data->>'hr_fee')::numeric AS solver_fee_out,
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
        b.gross_est_out,
        b.user_est_out,
        b.solver_fee_out,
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
        gross_est_out,
        user_est_out,
        solver_fee_out,
        SUM((od->>'Spend')::numeric) AS spend,
        SUM((od->>'UnfilledAmount')::numeric) AS unfilled
    FROM expanded
    WHERE od->>'From' = asset_in
    GROUP BY log_id, group_order_id, asset_in, asset_out, status, created_at, updated_at, user_net_promise, hr_amount_out, gross_est_out, user_est_out, solver_fee_out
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
    b.log_id,
    i.group_order_id AS id,
    i.asset_in || '->' || i.asset_out AS pair,
    i.status,
    i.created_at,
    i.updated_at,
    i.user_net_promise,
    i.gross_est_out,
    i.user_est_out,
    i.solver_fee_out,
    i.unfilled,
    o.exec_out,
    (i.spend - i.unfilled) / NULLIF(i.spend, 0) AS filled_ratio,
    i.user_net_promise * ((i.spend - i.unfilled) / NULLIF(i.spend, 0)) AS target_promise,
    b.asset_in,
    b.asset_out,
    b.orders_data,
    b.quote_log_data
FROM input_leg i
JOIN output_leg o ON o.log_id = i.log_id
JOIN base b ON b.log_id = i.log_id;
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

            chain_pairs_by_pair: Dict[tuple, List[Dict[str, Any]]] = {}
            metric_pairs = sorted(
                {
                    (row["asset_in"], row["asset_out"])
                    for row in metrics_rows
                    if row.get("asset_in") and row.get("asset_out")
                }
            )
            if metric_pairs:
                metric_asset_ins = [pair[0] for pair in metric_pairs]
                metric_asset_outs = [pair[1] for pair in metric_pairs]
                with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute(
                        _SQL_PAIR_CHAINS,
                        {
                            "start": start,
                            "end": end,
                            "asset_ins": metric_asset_ins,
                            "asset_outs": metric_asset_outs,
                        },
                    )
                    for row in cursor.fetchall():
                        key = (row["asset_in"], row["asset_out"])
                        count = int(row.get("chain_count") or 0)
                        chain_pairs_by_pair.setdefault(key, []).append(
                            {
                                "asset_in_chain": row.get("asset_in_chain"),
                                "asset_out_chain": row.get("asset_out_chain"),
                                "count": count,
                                "has_data": count > 0,
                            }
                        )

            fee_room_by_pair: Dict[tuple, Dict[str, Any]] = {}
            with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(
                    _SQL_FEE_ROOM_SUMMARY,
                    {
                        "start": start,
                        "end": end,
                        "our_solver_id": OUR_SOLVER_ID,
                        "asset_in": None,
                        "asset_out": None,
                        "asset_in_chain": None,
                        "asset_out_chain": None,
                        "competitor": None,
                    },
                )
                for row in cursor.fetchall():
                    key = (row["asset_in"], row["asset_out"])
                    fee_room_by_pair[key] = {
                        "median_gap_percent": float(row["median_gap_percent"])
                        if row["median_gap_percent"] is not None
                        else None,
                        "median_original_fee_percent": float(
                            row["median_original_fee_percent"]
                        )
                        if row["median_original_fee_percent"] is not None
                        else None,
                        "median_required_fee_percent": float(
                            row["median_required_fee_percent"]
                        )
                        if row["median_required_fee_percent"] is not None
                        else None,
                        "winnable_volume_sum": float(row["winnable_volume_sum"] or 0),
                        "total_lost_volume_sum": float(
                            row["total_lost_volume_sum"] or 0
                        ),
                    }

            pair_rows = [
                row for row in pair_groups if row["group_order_id"] is not None
            ]
            group_ids = [row["group_order_id"] for row in pair_rows]
            asset_ins = [row["asset_in"] for row in pair_rows]
            asset_outs = [row["asset_out"] for row in pair_rows]

            core_stats_by_pair: Dict[tuple, Dict[str, Any]] = {}
            core_venue_by_pair: Dict[tuple, Dict[str, Any]] = {}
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
                with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute(
                        _SQL_CORE_PAIR_VENUE_DOMINANCE,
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
                        total_volume = float(row.get("total_match_volume_usd") or 0)
                        dominant_volume = float(
                            row.get("dominant_venue_volume_usd") or 0
                        )
                        venue_id = row.get("dominant_venue_id")
                        if venue_id in (None, 0):
                            venue_name = "UNKNOWN"
                        else:
                            venue_name = VENUE_MAP.get(venue_id, "UNKNOWN")
                            if venue_name == "UNDEFINED":
                                venue_name = "UNKNOWN"
                        share = (
                            dominant_volume / total_volume if total_volume > 0 else None
                        )
                        core_venue_by_pair[key] = {
                            "dominant_venue": venue_name,
                            "dominant_venue_share": share,
                            "total_match_volume_usd": total_volume,
                            "dominant_venue_volume_usd": dominant_volume,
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
                venue_stats = core_venue_by_pair.get(
                    key,
                    {
                        "dominant_venue": "UNKNOWN",
                        "dominant_venue_share": None,
                        "total_match_volume_usd": 0.0,
                        "dominant_venue_volume_usd": 0.0,
                    },
                )
                fee_room = fee_room_by_pair.get(
                    key,
                    {
                        "median_gap_percent": None,
                        "median_original_fee_percent": None,
                        "median_required_fee_percent": None,
                        "winnable_volume_sum": 0.0,
                        "total_lost_volume_sum": 0.0,
                    },
                )
                row["volume_usd"] = st["volume_usd"]
                row["total_fees"] = st["total_fees"]
                row["market_orders"] = st["market_orders"]
                row["limit_orders"] = st["limit_orders"]
                row["p90_latency"] = st["p90_latency"]
                row["dominant_venue"] = venue_stats["dominant_venue"]
                row["dominant_venue_share"] = venue_stats["dominant_venue_share"]
                row["total_match_volume_usd"] = venue_stats["total_match_volume_usd"]
                row["dominant_venue_volume_usd"] = venue_stats[
                    "dominant_venue_volume_usd"
                ]
                row["chain_pairs"] = chain_pairs_by_pair.get(key, [])
                row["fee_room_gap_percent"] = fee_room["median_gap_percent"]
                row["fee_room_original_fee_percent"] = fee_room[
                    "median_original_fee_percent"
                ]
                row["fee_room_required_fee_percent"] = fee_room[
                    "median_required_fee_percent"
                ]
                row["fee_room_winnable_volume_usd"] = fee_room["winnable_volume_sum"]
                row["fee_room_total_lost_volume_usd"] = fee_room[
                    "total_lost_volume_sum"
                ]
                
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

                anomaly_reasons = []
                miss_value = row.get("miss_w_mean")
                if miss_value is not None and abs(float(miss_value)) > ANOMALY_MISS_ABS_THRESHOLD:
                    anomaly_reasons.append("HIGH_MISS")
                latency_value = row.get("p90_latency")
                if latency_value is not None and float(latency_value) > ANOMALY_LATENCY_MS_THRESHOLD:
                    anomaly_reasons.append("HIGH_LATENCY")
                if ANOMALY_NEGATIVE_PROFIT_ENABLED:
                    net_profit_value = row.get("net_profit_usd")
                    if net_profit_value is not None and float(net_profit_value) < 0:
                        anomaly_reasons.append("NEGATIVE_PROFIT")

                row["anomaly_reasons"] = anomaly_reasons
                row["is_anomaly"] = bool(anomaly_reasons)
                assert row["is_anomaly"] == bool(row["anomaly_reasons"])

            return metrics_rows
        except Exception:
            import traceback

            traceback.print_exc()
            raise
    finally:
        broker_pool.putconn(broker_conn)
        core_pool.putconn(core_conn)


def get_fee_room_summary(
    start: datetime, end: datetime
) -> List[Dict[str, Any]]:
    pools = get_pools()
    broker_pool = pools["broker_intents"]
    broker_conn = broker_pool.getconn()
    try:
        with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute(
                _SQL_FEE_ROOM_SUMMARY,
                {
                    "start": start,
                    "end": end,
                    "our_solver_id": OUR_SOLVER_ID,
                    "asset_in": None,
                    "asset_out": None,
                    "asset_in_chain": None,
                    "asset_out_chain": None,
                    "competitor": None,
                },
            )
            return [dict(row) for row in cursor.fetchall()]
    finally:
        broker_pool.putconn(broker_conn)


def get_lost_deals(
    start: datetime,
    end: datetime,
    limit: int,
    offset: int,
    asset_in: Optional[str] = None,
    asset_out: Optional[str] = None,
    asset_in_chain: Optional[str] = None,
    asset_out_chain: Optional[str] = None,
    sort_by: str = "time",
    sort_dir: str = "desc",
    mode: str = "standard",
) -> Dict[str, Any]:
    pools = get_pools()
    broker_pool = pools["broker_intents"]
    broker_conn = broker_pool.getconn()
    try:
        sort_key = (sort_by or "time").lower()
        sort_dir_key = (sort_dir or "desc").lower()
        order_map = {
            "time": "created_at",
            "volume": "tx_volume_usd",
            "gap": "gap_percent",
        }
        order_col = order_map.get(sort_key, "created_at")
        order_dir = "ASC" if sort_dir_key == "asc" else "DESC"
        order_clause = f"ORDER BY {order_col} {order_dir} NULLS LAST"

        mode_key = (mode or "standard").lower()
        if mode_key == "anomaly":
            mode_filter = "gap_percent > 2.0"
        else:
            mode_filter = "gap_percent <= 2.0"
        filter_clause = f"WHERE gap_percent IS NOT NULL AND {mode_filter}"

        params = {
            "start": start,
            "end": end,
            "our_solver_id": OUR_SOLVER_ID,
            "asset_in": asset_in,
            "asset_out": asset_out,
            "asset_in_chain": asset_in_chain,
            "asset_out_chain": asset_out_chain,
            "competitor": None,
            "limit": limit,
            "offset": offset,
        }
        with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute(
                f"{_SQL_LOST_DEALS_COUNT_BASE}\n{filter_clause};",
                params,
            )
            total_row = cursor.fetchone() or {}
            total = int(total_row.get("total") or 0)

        with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute(
                f"{_SQL_LOST_DEALS_QUERY_BASE}\n{filter_clause}\n{order_clause}\nLIMIT %(limit)s\nOFFSET %(offset)s;",
                params,
            )
            deals = [dict(row) for row in cursor.fetchall()]

        with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute(_SQL_LOST_DEALS_SUMMARY, params)
            summary_row = cursor.fetchone() or {}

        return {"total": total, "deals": deals, "summary": summary_row}
    finally:
        broker_pool.putconn(broker_conn)


def get_lost_deals_deep_dive(
    start: datetime,
    end: datetime,
    asset_in: str,
    asset_out: str,
    asset_in_chain: Optional[str],
    asset_out_chain: Optional[str],
    group_by: str = "bucket",
) -> List[Dict[str, Any]]:
    pools = get_pools()
    broker_pool = pools["broker_intents"]
    broker_conn = broker_pool.getconn()
    try:
        group_key = (group_by or "bucket").lower()
        if group_key == "competitor":
            group_field = "winner_id"
            order_clause = "ORDER BY total_volume_usd DESC NULLS LAST"
        else:
            group_field = "volume_bucket"
            order_clause = (
                "ORDER BY CASE volume_bucket "
                "WHEN '0-1k' THEN 1 "
                "WHEN '1k-10k' THEN 2 "
                "WHEN '10k-100k' THEN 3 "
                "WHEN '100k-1m' THEN 4 "
                "WHEN '1m+' THEN 5 "
                "ELSE 999 END ASC, volume_bucket ASC"
            )

        query = (
            f"{_SQL_LOST_DEALS_DEEP_DIVE_BASE}\n"
            "SELECT\n"
            "    asset_in_chain,\n"
            "    asset_out_chain,\n"
            "    asset_in,\n"
            "    asset_out,\n"
            f"    {group_field} AS group_key,\n"
            "    COUNT(*) AS count,\n"
            "    SUM(COALESCE(tx_volume_usd, 0)) AS total_volume_usd,\n"
            "    SUM(gap_percent * tx_volume_usd) / NULLIF(SUM(tx_volume_usd), 0) AS weighted_mean_gap,\n"
            "    MAX(r.risk_p90) AS avg_risk_p90,\n"
            "    SUM(CASE WHEN required_fee > 0 THEN COALESCE(tx_volume_usd, 0) ELSE 0 END) AS winnable_vol_usd,\n"
            "    MIN(gap_percent) AS min_gap,\n"
            "    MAX(gap_percent) AS max_gap\n"
            "FROM bucketed\n"
            "CROSS JOIN risk_profile r\n"
            f"GROUP BY asset_in_chain, asset_out_chain, asset_in, asset_out, {group_field}\n"
            f"{order_clause};"
        )

        params = {
            "start": start,
            "end": end,
            "our_solver_id": OUR_SOLVER_ID,
            "asset_in": asset_in,
            "asset_out": asset_out,
            "asset_in_chain": asset_in_chain,
            "asset_out_chain": asset_out_chain,
            "competitor": None,
        }
        with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute(query, params)
            return [dict(row) for row in cursor.fetchall()]
    finally:
        broker_pool.putconn(broker_conn)


def get_lost_deals_routes(
    start: datetime,
    end: datetime,
    chain_in: Optional[str] = None,
    chain_out: Optional[str] = None,
    competitor: Optional[str] = None,
) -> List[Dict[str, Any]]:
    pools = get_pools()
    broker_pool = pools["broker_intents"]
    broker_conn = broker_pool.getconn()
    try:
        params = {
            "start": start,
            "end": end,
            "our_solver_id": OUR_SOLVER_ID,
            "asset_in": None,
            "asset_out": None,
            "asset_in_chain": chain_in,
            "asset_out_chain": chain_out,
            "competitor": competitor,
        }
        with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
            cursor.execute(_SQL_LOST_DEALS_ROUTES, params)
            rows = [dict(row) for row in cursor.fetchall()]

        routes: Dict[str, Dict[str, Any]] = {}
        for row in rows:
            route_key = str(row.get("route_key"))
            route = routes.get(route_key)
            if route is None:
                route_count = int(row.get("route_count") or 0)
                route = {
                    "route_key": route_key,
                    "route_meta": {
                        "in": row.get("asset_in"),
                        "in_chain": row.get("asset_in_chain"),
                        "out": row.get("asset_out"),
                        "out_chain": row.get("asset_out_chain"),
                    },
                    "metrics": {
                        "total_vol": row.get("route_total_lost_vol"),
                        "winnable_vol": row.get("route_winnable_vol"),
                        "avg_yield": row.get("route_avg_yield"),
                        "avg_gap": row.get("route_avg_gap"),
                        "min_gap": row.get("route_min_gap"),
                        "max_gap": row.get("route_max_gap"),
                        "count": route_count,
                        "top_winner": row.get("route_top_winner"),
                        "top_winner_share": row.get("route_top_winner_share"),
                        "risk_p90": row.get("route_risk_p90"),
                    },
                    "buckets": [],
                }
                routes[route_key] = route

            bucket_count = int(row.get("bucket_count") or 0)
            bucket_avg_gap = row.get("bucket_avg_gap")
            bucket_risk_p90 = row.get("bucket_risk_p90")
            if bucket_avg_gap is not None and bucket_risk_p90 is not None:
                status = "safe" if bucket_avg_gap > bucket_risk_p90 else "unsafe"
            else:
                status = "unknown"
            route["buckets"].append(
                {
                    "bucket_id": int(row.get("bucket_id") or 0),
                    "bucket": row.get("bucket_label"),
                    "vol": row.get("bucket_total_lost_vol"),
                    "winnable_vol": row.get("bucket_winnable_vol"),
                    "avg_yield": row.get("bucket_avg_yield"),
                    "avg_gap": bucket_avg_gap,
                    "min_gap": row.get("bucket_min_gap"),
                    "max_gap": row.get("bucket_max_gap"),
                    "count": bucket_count,
                    "top_winner": row.get("bucket_top_winner"),
                    "top_winner_share": row.get("bucket_top_winner_share"),
                    "risk_p90": bucket_risk_p90,
                    "status": status,
                    "is_low_data": bucket_count < 10,
                }
            )

        return list(routes.values())
    finally:
        broker_pool.putconn(broker_conn)


def _percentile_cont(values: List[float], percentile: float) -> float | None:
    if not values:
        return None
    ordered = sorted(values)
    if len(ordered) == 1:
        return float(ordered[0])
    pos = (len(ordered) - 1) * percentile
    lower = int(math.floor(pos))
    upper = int(math.ceil(pos))
    if lower == upper:
        return float(ordered[lower])
    lower_val = ordered[lower]
    upper_val = ordered[upper]
    return float(lower_val + (upper_val - lower_val) * (pos - lower))


def get_pair_venues(
    asset_in: str,
    asset_out: str,
    start: datetime,
    end: datetime,
    debug: bool = False,
    limit: Optional[int] = None,
) -> Tuple[List[Dict[str, Any]], Optional[Dict[str, Any]]]:
    pools = get_pools()
    broker_pool = pools["broker_intents"]
    core_pool = pools["the_one_core"]
    broker_conn = broker_pool.getconn()
    core_conn = core_pool.getconn()
    try:
        try:
            with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(
                    _SQL_PAIR_VENUE_BASE,
                    {
                        "start": start,
                        "end": end,
                        "asset_in": asset_in,
                        "asset_out": asset_out,
                    },
                )
                order_rows = [dict(row) for row in cursor.fetchall()]

            debug_meta = None
            if debug:
                debug_meta = {
                    "liquidity_source_counts": [],
                    "null_liquidity_source_count": 0,
                    "undefined_count": 0,
                    "unknown_due_to_unmapped_count": 0,
                    "latency_capped": False,
                    "latency_orders_used": 0,
                    "estimate_missing_match_count": 0,
                    "missing_est_price_count": 0,
                    "missing_fill_count": 0,
                    "missing_side_count": 0,
                    "invalid_target_out_count": 0,
                }
            if not order_rows:
                return [], debug_meta

            group_ids = {row["order_id"] for row in order_rows if row.get("order_id")}
            order_ids: List[Any] = []
            latency_by_order: Dict[Any, float] = {}
            latency_capped = False
            latency_orders_used = 0
            core_order_side: Dict[Any, int] = {}
            est_price_by_hop_venue: Dict[Tuple[Any, int], float] = {}
            hop_tokens: Dict[Any, Tuple[Optional[int], Optional[int]]] = {}
            missing_est_price_count = 0
            missing_fill_count = 0
            missing_side_count = 0
            invalid_target_out_count = 0
            core_order_to_solver: Dict[Any, Any] = {}
            core_order_type: Dict[Any, int] = {}

            if group_ids:
                with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute(
                        """
                        SELECT
                            id,
                            group_id,
                            status_id,
                            type_id,
                            side_id,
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
                    order_id = row.get("id")
                    if order_id is None:
                        continue
                    group_id = row.get("group_id")
                    type_id = row.get("type_id")
                    side_id = row.get("side_id")
                    if type_id is not None:
                        core_order_type[order_id] = int(type_id)
                    if side_id is not None:
                        core_order_side[order_id] = int(side_id)
                    solver_key = group_id if group_id not in (None, 0) else order_id
                    if solver_key in group_ids:
                        core_order_to_solver[order_id] = solver_key
                    order_ids.append(order_id)
                    if len(latency_by_order) >= MAX_ORDER_IDS:
                        latency_capped = True
                        continue
                    created_at = row.get("created_at")
                    closed_at = row.get("closed_at")
                    if created_at and closed_at:
                        latency_by_order[order_id] = (
                            (closed_at - created_at).total_seconds() * 1000
                        )

                with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute(
                        _SQL_PAIR_VENUE_ESTIMATES,
                        {"group_ids": list(group_ids)},
                    )
                    for row in cursor.fetchall():
                        hop_id = row.get("hop_id")
                        venue_id_raw = row.get("venue_id")
                        from_id_raw = row.get("from_id")
                        to_id_raw = row.get("to_id")
                        if hop_id is None or venue_id_raw is None:
                            continue
                        if hop_id not in hop_tokens:
                            from_id = None
                            to_id = None
                            try:
                                from_id = (
                                    int(from_id_raw) if from_id_raw is not None else None
                                )
                            except (TypeError, ValueError):
                                from_id = None
                            try:
                                to_id = int(to_id_raw) if to_id_raw is not None else None
                            except (TypeError, ValueError):
                                to_id = None
                            hop_tokens[hop_id] = (from_id, to_id)
                        try:
                            venue_id = int(venue_id_raw)
                        except (TypeError, ValueError):
                            continue
                        in_amount_raw = row.get("in_amount")
                        out_amount_raw = row.get("out_amount")
                        try:
                            in_amount = float(in_amount_raw) if in_amount_raw is not None else None
                            out_amount = (
                                float(out_amount_raw) if out_amount_raw is not None else None
                            )
                        except (TypeError, ValueError):
                            continue
                        if in_amount is None or out_amount is None or in_amount <= 0:
                            continue
                        est_price = out_amount / in_amount
                        if est_price <= 0:
                            continue
                        key = (hop_id, venue_id)
                        if key not in est_price_by_hop_venue:
                            est_price_by_hop_venue[key] = est_price
            if len(order_ids) > MAX_ORDER_IDS:
                latency_capped = True
            latency_orders_used = len(latency_by_order)

            venue_stats: Dict[str, Dict[str, Any]] = {}
            venue_miss_values: Dict[str, List[float]] = {}
            venue_miss_weighted_sum: Dict[str, float] = {}
            venue_miss_weighted_volume: Dict[str, float] = {}
            venue_miss_neg_count: Dict[str, int] = {}
            venue_miss_total_count: Dict[str, int] = {}
            miss_samples_by_venue: Dict[str, List[Dict[str, Any]]] = {}
            miss_sample_total = 0
            miss_sample_limit_per_venue = 3
            miss_sample_limit_total = 30
            if order_ids:
                order_id_set = set(order_ids)
                if debug:
                    with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                        cursor.execute(
                            """
                        SELECT
                            'sell_solver' AS side,
                            buyer_liquidity_source AS venue_id,
                            COUNT(*) AS count
                        FROM public.matches
                        WHERE sell_order_id = ANY(%(order_ids)s)
                          AND status IN (5, 6)
                          AND date >= %(start)s
                          AND date < %(end)s
                        GROUP BY buyer_liquidity_source
                        UNION ALL
                        SELECT
                            'buy_solver' AS side,
                            seller_liquidity_source AS venue_id,
                            COUNT(*) AS count
                        FROM public.matches
                        WHERE buy_order_id = ANY(%(order_ids)s)
                          AND status IN (5, 6)
                          AND date >= %(start)s
                          AND date < %(end)s
                        GROUP BY seller_liquidity_source;
                            """,
                            {"order_ids": list(order_id_set), "start": start, "end": end},
                        )
                        debug_rows = [dict(row) for row in cursor.fetchall()]
                    null_count = 0
                    undefined_count = 0
                    unmapped_count = 0
                    for row in debug_rows:
                        venue_id = row.get("venue_id")
                        count = int(row.get("count") or 0)
                        if venue_id is None:
                            null_count += count
                        elif venue_id == 0:
                            undefined_count += count
                        else:
                            venue_name = VENUE_MAP.get(venue_id)
                            if venue_name is None or venue_name == "UNDEFINED":
                                unmapped_count += count
                    top_counts = sorted(
                        debug_rows, key=lambda row: row.get("count") or 0, reverse=True
                    )[:20]
                    debug_meta = {
                        "liquidity_source_counts": top_counts,
                        "null_liquidity_source_count": null_count,
                        "undefined_count": undefined_count,
                        "unknown_due_to_unmapped_count": unmapped_count,
                        "latency_capped": latency_capped,
                        "latency_orders_used": latency_orders_used,
                        "estimate_missing_match_count": 0,
                        "missing_est_price_count": 0,
                        "missing_fill_count": 0,
                        "missing_side_count": 0,
                        "invalid_target_out_count": 0,
                    }
                with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute(
                        """
                        SELECT
                            id AS match_id,
                            sell_order_id,
                            buy_order_id,
                            seller_liquidity_source,
                            buyer_liquidity_source,
                            fill_amount,
                            fill_value,
                            fee_amount,
                            fee_currency_id,
                            filled_value_usd,
                            network_fee_usd
                        FROM public.matches
                        WHERE (sell_order_id = ANY(%(order_ids)s)
                           OR buy_order_id = ANY(%(order_ids)s))
                          AND status IN (5, 6)
                          AND date >= %(start)s
                          AND date < %(end)s
                        ORDER BY id ASC;
                        """,
                        {"order_ids": list(order_id_set), "start": start, "end": end},
                    )
                    for row in cursor.fetchall():
                        buy_order_id = row.get("buy_order_id")
                        sell_order_id = row.get("sell_order_id")
                        if buy_order_id in order_id_set:
                            order_id = buy_order_id
                            venue_id = row.get("seller_liquidity_source")
                        elif sell_order_id in order_id_set:
                            order_id = sell_order_id
                            venue_id = row.get("buyer_liquidity_source")
                        else:
                            continue
                        venue_id_value = venue_id
                        if venue_id in (None, 0):
                            venue_id = 0
                        if venue_id == 0:
                            venue_name = "UNKNOWN"
                        else:
                            venue_name = VENUE_MAP.get(venue_id, "UNKNOWN")
                            if venue_name == "UNDEFINED":
                                venue_name = "UNKNOWN"
                        stats = venue_stats.setdefault(
                            venue_name,
                            {
                                "venue": venue_name,
                                "total_orders": 0,
                                "volume_usd": 0.0,
                                "net_profit_usd": None,
                                "match_count": 0,
                                "order_ids": set(),
                            },
                        )
                        stats["volume_usd"] += float(row.get("filled_value_usd") or 0)
                        stats["match_count"] += 1
                        stats["order_ids"].add(order_id)
                        match_id = row.get("match_id")
                        match_usd = float(row.get("filled_value_usd") or 0)
                        side_id = core_order_side.get(order_id)
                        fill_amount_raw = row.get("fill_amount")
                        fill_value_raw = row.get("fill_value")
                        fee_amount_raw = row.get("fee_amount")
                        fee_currency_raw = row.get("fee_currency_id")
                        actual_in = None
                        actual_out = None
                        fee_amount = None
                        fee_currency_id = None
                        fill_amount = None
                        fill_value = None
                        try:
                            fee_amount = float(fee_amount_raw) if fee_amount_raw is not None else None
                        except (TypeError, ValueError):
                            fee_amount = None
                        try:
                            fee_currency_id = (
                                int(fee_currency_raw)
                                if fee_currency_raw not in (None, 0)
                                else None
                            )
                        except (TypeError, ValueError):
                            fee_currency_id = None
                        if fill_amount_raw is not None and fill_value_raw is not None:
                            try:
                                fill_amount = float(fill_amount_raw)
                                fill_value = float(fill_value_raw)
                            except (TypeError, ValueError):
                                fill_amount = None
                                fill_value = None
                        est_price = None
                        if venue_id_value not in (None, 0):
                            try:
                                venue_id_int = int(venue_id_value)
                            except (TypeError, ValueError):
                                venue_id_int = None
                            if venue_id_int is not None:
                                est_price = est_price_by_hop_venue.get(
                                    (order_id, venue_id_int)
                                )
                        computed = False
                        reason = None
                        if venue_id_value not in (None, 0):
                            if est_price is None:
                                reason = "missing_est"
                            elif fill_amount is None or fill_value is None:
                                reason = "missing_fill"
                            elif side_id not in (OrderSide.BID.value, OrderSide.ASK.value):
                                reason = "missing_side"
                            else:
                                from_id, to_id = hop_tokens.get(order_id, (None, None))
                                if side_id == OrderSide.BID.value:
                                    actual_out = fill_amount
                                    actual_in = fill_value
                                    if (
                                        fee_amount is not None
                                        and fee_amount > 0
                                        and fee_currency_id is not None
                                        and fee_currency_id == from_id
                                    ):
                                        actual_in += fee_amount
                                else:
                                    actual_in = fill_amount
                                    actual_out = fill_value
                                    if (
                                        fee_amount is not None
                                        and fee_amount > 0
                                        and fee_currency_id is not None
                                        and fee_currency_id == to_id
                                    ):
                                        actual_out = max(actual_out - fee_amount, 0.0)
                                if actual_in is None or actual_out is None or actual_in <= 0 or est_price <= 0:
                                    reason = "invalid_target"
                                else:
                                    target_out = actual_in * est_price
                                    if target_out <= 0:
                                        reason = "invalid_target"
                                    else:
                                        miss_pct = (target_out - actual_out) / target_out
                                        if abs(miss_pct) > MAX_ABS_VENUE_MISS:
                                            reason = "outlier"
                                        else:
                                            venue_miss_values.setdefault(venue_name, []).append(miss_pct)
                                            venue_miss_total_count[venue_name] = (
                                                venue_miss_total_count.get(venue_name, 0) + 1
                                            )
                                            if (target_out - actual_out) > 0:
                                                venue_miss_neg_count[venue_name] = (
                                                    venue_miss_neg_count.get(venue_name, 0) + 1
                                                )
                                            weight = match_usd
                                            network_fee_usd = row.get("network_fee_usd")
                                            if network_fee_usd is not None:
                                                try:
                                                    weight = max(match_usd - float(network_fee_usd), 0.0)
                                                except (TypeError, ValueError):
                                                    weight = match_usd
                                            if weight > 0:
                                                venue_miss_weighted_sum[venue_name] = (
                                                    venue_miss_weighted_sum.get(venue_name, 0.0)
                                                    + weight * miss_pct
                                                )
                                                venue_miss_weighted_volume[venue_name] = (
                                                    venue_miss_weighted_volume.get(venue_name, 0.0)
                                                    + weight
                                                )
                                            if debug:
                                                samples = miss_samples_by_venue.setdefault(venue_name, [])
                                                abs_miss = abs(miss_pct)
                                                sample = {
                                                    "venue": venue_name,
                                                    "match_id": match_id,
                                                    "hop_order_id": order_id,
                                                    "side_id": side_id,
                                                    "fill_amount": fill_amount,
                                                    "fill_value": fill_value,
                                                    "fee_amount": fee_amount,
                                                    "fee_currency_id": fee_currency_id,
                                                    "from_id": from_id,
                                                    "to_id": to_id,
                                                    "fee_applied_in": fee_amount is not None
                                                    and fee_amount > 0
                                                    and fee_currency_id is not None
                                                    and fee_currency_id == from_id
                                                    and side_id == OrderSide.BID.value,
                                                    "fee_applied_out": fee_amount is not None
                                                    and fee_amount > 0
                                                    and fee_currency_id is not None
                                                    and fee_currency_id == to_id
                                                    and side_id == OrderSide.ASK.value,
                                                    "est_price": est_price,
                                                    "actual_in": actual_in,
                                                    "actual_out": actual_out,
                                                    "target_out": target_out,
                                                    "miss_pct": miss_pct,
                                                    "weight_used": weight,
                                                    "_abs_miss": abs_miss,
                                                }
                                                if (
                                                    len(samples) < miss_sample_limit_per_venue
                                                    and miss_sample_total < miss_sample_limit_total
                                                ):
                                                    samples.append(sample)
                                                    miss_sample_total += 1
                                                else:
                                                    min_idx = None
                                                    min_abs = None
                                                    for idx, existing in enumerate(samples):
                                                        existing_abs = existing.get("_abs_miss", 0)
                                                        if min_abs is None or existing_abs < min_abs:
                                                            min_abs = existing_abs
                                                            min_idx = idx
                                                    if min_abs is not None and abs_miss > min_abs:
                                                        samples[min_idx] = sample
                                            computed = True
                        if debug and not computed and venue_id_value not in (None, 0):
                            if reason == "missing_est":
                                missing_est_price_count += 1
                            elif reason == "missing_fill":
                                missing_fill_count += 1
                            elif reason == "missing_side":
                                missing_side_count += 1
                            elif reason == "invalid_target":
                                invalid_target_out_count += 1
                            elif reason == "outlier":
                                invalid_target_out_count += 1

            results = []
            for stats in venue_stats.values():
                order_id_set = stats["order_ids"]
                market_orders = 0
                limit_orders = 0
                for order_id in order_id_set:
                    order_type = core_order_type.get(order_id)
                    if order_type == 1:
                        market_orders += 1
                    elif order_type == 2:
                        limit_orders += 1
                total_orders = len(order_id_set)
                latencies = [
                    latency_by_order[order_id]
                    for order_id in order_id_set
                    if order_id in latency_by_order
                ]
                venue_name = stats["venue"]
                miss_values = venue_miss_values.get(venue_name, [])
                weighted_sum = venue_miss_weighted_sum.get(venue_name, 0.0)
                weighted_volume = venue_miss_weighted_volume.get(venue_name, 0.0)
                neg_count = venue_miss_neg_count.get(venue_name, 0)
                total_count = venue_miss_total_count.get(venue_name, 0)
                solver_order_ids = {
                    core_order_to_solver.get(order_id)
                    for order_id in order_id_set
                    if core_order_to_solver.get(order_id) is not None
                }
                solver_order_count = len(solver_order_ids)
                total_orders = solver_order_count
                results.append(
                    {
                        "venue": stats["venue"],
                        "total_orders": total_orders,
                        "match_count": stats["match_count"],
                        "volume_usd": stats["volume_usd"],
                        "core_orders": len(stats["order_ids"]),
                        "market_orders": market_orders,
                        "limit_orders": limit_orders,
                        "net_profit_usd": stats["net_profit_usd"],
                        "volume_share": None,
                        "miss_p90": _percentile_cont(miss_values, 0.9)
                        if miss_values
                        else None,
                        "miss_w_mean": (weighted_sum / weighted_volume)
                        if weighted_volume > 0
                        else None,
                        "neg_rate": (neg_count / total_count) if total_count > 0 else None,
                        "p90_latency": _percentile_cont(latencies, 0.9),
                    }
                )

            total_volume_usd = sum(row.get("volume_usd") or 0 for row in results)
            if total_volume_usd > 0:
                for row in results:
                    row["volume_share"] = (row.get("volume_usd") or 0) / total_volume_usd

            results.sort(key=lambda row: row.get("volume_usd") or 0, reverse=True)
            if limit is not None:
                results = results[:limit]
            if debug_meta is not None:
                debug_meta["missing_est_price_count"] = missing_est_price_count
                debug_meta["missing_fill_count"] = missing_fill_count
                debug_meta["missing_side_count"] = missing_side_count
                debug_meta["invalid_target_out_count"] = invalid_target_out_count
                debug_meta["estimate_missing_match_count"] = (
                    missing_est_price_count
                    + missing_fill_count
                    + missing_side_count
                    + invalid_target_out_count
                )
                debug_meta["miss_formula"] = "(target_out - actual_out) / target_out"
                debug_meta["miss_sign_convention"] = "positive_is_worse"
                if miss_samples_by_venue:
                    cleaned: Dict[str, List[Dict[str, Any]]] = {}
                    for venue_name, samples in miss_samples_by_venue.items():
                        cleaned_samples = []
                        for sample in samples:
                            cleaned_sample = {k: v for k, v in sample.items() if k != "_abs_miss"}
                            cleaned_samples.append(cleaned_sample)
                        cleaned[venue_name] = cleaned_samples
                    debug_meta["miss_samples_by_venue"] = cleaned
            return results, debug_meta
        except Exception:
            import traceback

            traceback.print_exc()
            raise
    finally:
        broker_pool.putconn(broker_conn)
        core_pool.putconn(core_conn)


def get_venues_summary(
    start: datetime,
    end: datetime,
    limit: Optional[int] = None,
) -> List[Dict[str, Any]]:
    pools = get_pools()
    broker_pool = pools["broker_intents"]
    core_pool = pools["the_one_core"]
    broker_conn = broker_pool.getconn()
    core_conn = core_pool.getconn()
    try:
        try:
            solver_keys: set[Any] = set()
            with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(
                    """
                    SELECT DISTINCT (group_order_id)::bigint AS solver_key
                    FROM public.enriched_quote_logs
                    WHERE created_at >= %(start)s
                      AND created_at < %(end)s
                      AND status IN (5, 6)
                      AND group_order_id IS NOT NULL
                      AND group_order_id::text ~ '^[0-9]+$';
                    """,
                    {"start": start, "end": end},
                )
                for row in cursor.fetchall():
                    solver_key = row.get("solver_key")
                    if solver_key is not None:
                        solver_keys.add(solver_key)

            with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(
                    """
                    SELECT
                        sell_order_id,
                        buy_order_id,
                        seller_liquidity_source,
                        buyer_liquidity_source,
                        filled_value_usd
                    FROM public.matches
                    WHERE date >= %(start)s
                      AND date < %(end)s
                      AND status IN (5, 6);
                    """,
                    {"start": start, "end": end},
                )
                match_rows = [dict(row) for row in cursor.fetchall()]

            if not match_rows:
                return []

            order_ids: set[Any] = set()
            for row in match_rows:
                seller_id = row.get("sell_order_id")
                buyer_id = row.get("buy_order_id")
                if seller_id is not None:
                    order_ids.add(seller_id)
                if buyer_id is not None:
                    order_ids.add(buyer_id)

            core_order_to_solver: Dict[Any, Any] = {}
            solver_core_order_ids: set[Any] = set()
            latency_by_order: Dict[Any, float] = {}
            eligible_orders: set[Any] = set()
            if order_ids:
                if solver_keys:
                    with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                        cursor.execute(
                            """
                            SELECT id, group_id, status_id
                            FROM public.orders
                            WHERE id = ANY(%(order_ids)s)
                              AND status_id IN (5, 6);
                            """,
                            {"order_ids": list(order_ids)},
                        )
                        for row in cursor.fetchall():
                            order_id = row.get("id")
                            if order_id is None:
                                continue
                            group_id = row.get("group_id")
                            solver_key = (
                                group_id if group_id not in (None, 0) else order_id
                            )
                            if solver_key in solver_keys:
                                core_order_to_solver[order_id] = solver_key
                                solver_core_order_ids.add(order_id)

                if solver_core_order_ids:
                    with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                        cursor.execute(
                            """
                            SELECT id, status_id, created_at, closed_at
                            FROM public.orders
                            WHERE id = ANY(%(order_ids)s)
                              AND status_id IN (5, 6);
                            """,
                            {"order_ids": list(solver_core_order_ids)},
                        )
                        for row in cursor.fetchall():
                            order_id = row.get("id")
                            if order_id is None:
                                continue
                            eligible_orders.add(order_id)
                            if len(latency_by_order) >= MAX_ORDER_IDS:
                                continue
                            created_at = row.get("created_at")
                            closed_at = row.get("closed_at")
                            if created_at and closed_at:
                                latency_by_order[order_id] = (
                                    (closed_at - created_at).total_seconds() * 1000
                                )

            venue_stats: Dict[str, Dict[str, Any]] = {}
            for row in match_rows:
                seller_id = row.get("sell_order_id")
                buyer_id = row.get("buy_order_id")
                seller_in_solver = (
                    seller_id is not None and seller_id in solver_core_order_ids
                )
                buyer_in_solver = buyer_id is not None and buyer_id in solver_core_order_ids
                if not seller_in_solver and not buyer_in_solver:
                    continue
                seller_source = row.get("seller_liquidity_source")
                buyer_source = row.get("buyer_liquidity_source")
                # Prefer BUY-side mapping if both sides are solver orders.
                if buyer_in_solver:
                    venue_id = seller_source if seller_source not in (None, 0) else 0
                else:
                    venue_id = buyer_source if buyer_source not in (None, 0) else 0
                if venue_id == 0:
                    venue_name = "UNKNOWN"
                else:
                    venue_name = VENUE_MAP.get(venue_id, "UNKNOWN")
                    if venue_name == "UNDEFINED":
                        venue_name = "UNKNOWN"
                stats = venue_stats.setdefault(
                    venue_name,
                    {
                        "venue": venue_name,
                        "total_orders": 0,
                        "match_count": 0,
                        "volume_usd": 0.0,
                        "order_ids": set(),
                    },
                )
                stats["volume_usd"] += float(row.get("filled_value_usd") or 0)
                stats["match_count"] += 1
                if seller_in_solver:
                    stats["order_ids"].add(seller_id)
                if buyer_in_solver:
                    stats["order_ids"].add(buyer_id)

            venue_solver_orders: Dict[str, set] = {}
            for stats in venue_stats.values():
                venue_name = stats["venue"]
                for order_id in stats["order_ids"]:
                    solver_key = core_order_to_solver.get(order_id)
                    if solver_key is None:
                        continue
                    venue_solver_orders.setdefault(venue_name, set()).add(solver_key)

            results = []
            for stats in venue_stats.values():
                order_id_set = stats["order_ids"] & eligible_orders
                latencies = [
                    latency_by_order[order_id]
                    for order_id in order_id_set
                    if order_id in latency_by_order
                ]
                total_orders = len(venue_solver_orders.get(stats["venue"], set()))
                results.append(
                    {
                        "venue": stats["venue"],
                        "total_orders": total_orders,
                        "match_count": stats["match_count"],
                        "volume_usd": stats["volume_usd"],
                        "volume_share": None,
                        "miss_p90": None,
                        "miss_w_mean": None,
                        "neg_rate": None,
                        "net_profit_usd": None,
                        "p90_latency": _percentile_cont(latencies, 0.9),
                    }
                )

            total_volume_usd = sum(row.get("volume_usd") or 0 for row in results)
            if total_volume_usd > 0:
                for row in results:
                    row["volume_share"] = (row.get("volume_usd") or 0) / total_volume_usd

            results.sort(key=lambda row: row.get("volume_usd") or 0, reverse=True)
            if limit is not None:
                results = results[:limit]
            return results
        except Exception:
            import traceback

            traceback.print_exc()
            raise
    finally:
        broker_pool.putconn(broker_conn)
        core_pool.putconn(core_conn)


def get_venues_compare(
    period_a_start: datetime,
    period_a_end: datetime,
    period_b_start: datetime,
    period_b_end: datetime,
    limit: Optional[int] = None,
) -> List[Dict[str, Any]]:
    period_a = get_venues_summary(period_a_start, period_a_end)
    period_b = get_venues_summary(period_b_start, period_b_end)
    map_a = {row.get("venue"): row for row in period_a}
    map_b = {row.get("venue"): row for row in period_b}
    venues = sorted(set(map_a.keys()) | set(map_b.keys()))

    def delta(a: Any, b: Any) -> Any:
        if a is None or b is None:
            return None
        return b - a

    results = []
    for venue in venues:
        row_a = map_a.get(venue)
        row_b = map_b.get(venue)
        results.append(
            {
                "venue": venue,
                "period_a": row_a,
                "period_b": row_b,
                "delta": {
                    "p90_latency": delta(
                        row_a.get("p90_latency") if row_a else None,
                        row_b.get("p90_latency") if row_b else None,
                    ),
                    "volume_usd": delta(
                        row_a.get("volume_usd") if row_a else None,
                        row_b.get("volume_usd") if row_b else None,
                    ),
                    "volume_share": delta(
                        row_a.get("volume_share") if row_a else None,
                        row_b.get("volume_share") if row_b else None,
                    ),
                    "total_orders": delta(
                        row_a.get("total_orders") if row_a else None,
                        row_b.get("total_orders") if row_b else None,
                    ),
                    "match_count": delta(
                        row_a.get("match_count") if row_a else None,
                        row_b.get("match_count") if row_b else None,
                    ),
                },
            }
        )

    results.sort(
        key=lambda row: (row.get("period_b") or {}).get("volume_usd") or 0,
        reverse=True,
    )
    if limit is not None:
        results = results[:limit]
    return results


def _to_decimal(value: Any) -> Decimal | None:
    if value is None:
        return None
    if isinstance(value, Decimal):
        return value
    try:
        return Decimal(str(value))
    except (InvalidOperation, ValueError, TypeError):
        return None


def _compute_solver_fee(
    gross_est_out: Decimal | None,
    user_est_out: Decimal | None,
    solver_fee_out: Decimal | None,
) -> tuple[Decimal | None, Decimal | None]:
    if solver_fee_out is None and gross_est_out is not None and user_est_out is not None:
        solver_fee_out = gross_est_out - user_est_out
    if solver_fee_out is not None and gross_est_out is not None and gross_est_out > 0:
        solver_fee_pct = (solver_fee_out / gross_est_out) * Decimal("100")
    else:
        solver_fee_pct = None
    return solver_fee_out, solver_fee_pct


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
                            SELECT
                                sell_order_id,
                                buy_order_id,
                                seller_liquidity_source,
                                buyer_liquidity_source,
                                filled_value_usd
                            FROM public.matches
                            WHERE (sell_order_id = ANY(%(order_ids)s)
                               OR buy_order_id = ANY(%(order_ids)s))
                              AND status IN (5, 6)
                              AND date >= %(start)s
                              AND date < %(end)s;
                            """,
                            {
                                "order_ids": list(order_to_match.keys()),
                                "start": start,
                                "end": end,
                            },
                        )
                        venue_volume_by_match: Dict[Any, Dict[int, float]] = {}
                        for row in cursor.fetchall():
                            sell_order_id = row.get("sell_order_id")
                            buy_order_id = row.get("buy_order_id")
                            if sell_order_id in order_to_match:
                                order_id = sell_order_id
                            elif buy_order_id in order_to_match:
                                order_id = buy_order_id
                            else:
                                continue
                            match_id = order_to_match.get(order_id)
                            if match_id is None:
                                continue
                            if order_id == buy_order_id:
                                venue_id = row.get("seller_liquidity_source")
                            else:
                                venue_id = row.get("buyer_liquidity_source")
                            if venue_id in (None, 0):
                                continue
                            match_usd = float(row.get("filled_value_usd") or 0)
                            if match_usd <= 0:
                                continue
                            per_match = venue_volume_by_match.setdefault(match_id, {})
                            per_match[venue_id] = per_match.get(venue_id, 0.0) + match_usd
                        venue_by_order = {}
                        for match_id, volumes in venue_volume_by_match.items():
                            if not volumes:
                                continue
                            dom_venue_id = max(volumes.items(), key=lambda item: item[1])[0]
                            venue_name = VENUE_MAP.get(dom_venue_id, "Unknown")
                            if venue_name == "UNDEFINED":
                                venue_name = "Unknown"
                            venue_by_order[match_id] = {
                                "venue": venue_name,
                                "venue_id": dom_venue_id,
                            }

            for row in orders:
                match_id = row.get("order_id")
                core_row = execution_map.get(match_id, {})
                row["status"] = core_row.get("status_id") or row.get("status")
                row["network_fee_usd"] = core_row.get("network_fee_usd", 0.0)
                row["fee"] = row["network_fee_usd"]
                row["exec_out_usd"] = core_row.get("exec_out_usd")
                row["fee_usd"] = row.get("network_fee_usd", 0.0)
                venue_info = venue_by_order.get(match_id)
                row["venue"] = venue_info.get("venue") if venue_info else "Unknown"
                row["venue_id"] = venue_info.get("venue_id") if venue_info else None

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

                gross_est_out = _to_decimal(row.get("gross_est_out"))
                user_est_out = _to_decimal(row.get("user_est_out"))
                solver_fee_out = _to_decimal(row.get("solver_fee_out"))
                solver_fee_out, solver_fee_pct = _compute_solver_fee(
                    gross_est_out,
                    user_est_out,
                    solver_fee_out,
                )

                row["gross_est_out"] = gross_est_out
                row["solver_fee_out"] = solver_fee_out
                row["solver_fee_pct"] = solver_fee_pct

            return orders
        except Exception:
            import traceback

            traceback.print_exc()
            raise
    finally:
        broker_pool.putconn(broker_conn)
        core_pool.putconn(core_conn)


def get_all_orders(
    start: datetime,
    end: datetime,
    page: int,
    page_size: int,
    sort: str,
    pair: Optional[str] = None,
    pair_slug: Optional[str] = None,
    venue: Optional[str] = None,
    min_miss: Optional[float] = None,
    max_latency: Optional[int] = None,
) -> Dict[str, Any]:
    pools = get_pools()
    broker_pool = pools["broker_intents"]
    core_pool = pools["the_one_core"]
    broker_conn = broker_pool.getconn()
    core_conn = core_pool.getconn()

    try:
        try:
            if page < 1:
                page = 1
            if page_size < 1:
                page_size = 1
            if page_size > 200:
                page_size = 200

            sort_field = "time"
            sort_direction = "desc"
            if sort:
                parts = sort.split("_", 1)
                if len(parts) == 2:
                    candidate_field, candidate_dir = parts
                    if candidate_field in {
                        "time",
                        "pair",
                        "order_id",
                        "venue",
                        "exec_out",
                        "unfilled",
                        "miss_pct",
                        "solver_fee_pct",
                        "latency_ms",
                    } and candidate_dir in {"asc", "desc"}:
                        sort_field = candidate_field
                        sort_direction = candidate_dir

            sort_sql_map = {
                "time": "created_at",
                "pair": "pair_label",
                "order_id": "order_id",
                "exec_out": "exec_out",
                "unfilled": "unfilled",
                "miss_pct": "miss_pct",
                "solver_fee_pct": "solver_fee_pct_calc",
            }
            sort_expr = sort_sql_map.get(sort_field, "created_at")
            sort_dir = "ASC" if sort_direction == "asc" else "DESC"
            order_by = f"{sort_expr} {sort_dir}"

            pair_filter = pair.strip().lower() if pair else None
            pair_slug_filter = pair_slug.strip().lower() if pair_slug else None
            pair_slug_norm = None
            if pair_slug_filter:
                pair_slug_norm = (
                    pair_slug_filter.replace("->", "-").replace("/", "-").replace(" ", "")
                )
            pair_like = None
            if pair_filter and not pair_slug_norm:
                pair_like = f"%{pair_filter}%"
            min_miss_value = float(min_miss) if min_miss is not None else None

            count_params = {
                "start": start,
                "end": end,
                "pair_slug_norm": pair_slug_norm,
                "pair_like": pair_like,
                "min_miss": min_miss_value,
            }

            with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(_SQL_ORDER_IDS_COUNT, count_params)
                count_row = cursor.fetchone() or {}
                total_items = int(count_row.get("total_items") or 0)

            total_pages = math.ceil(total_items / page_size) if total_items else 0
            if total_pages and page > total_pages:
                page = total_pages
            offset = (page - 1) * page_size

            if total_items == 0:
                return {
                    "orders": [],
                    "pagination": {
                        "page": page,
                        "page_size": page_size,
                        "total_pages": 0,
                        "total_items": 0,
                        "has_next": False,
                    },
                }

            page_params = {
                **count_params,
                "limit": page_size,
                "offset": offset,
            }
            with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(_SQL_ORDER_IDS_PAGE.replace("__ORDER_BY__", order_by), page_params)
                order_ids = [
                    row["order_id"]
                    for row in cursor.fetchall()
                    if row.get("order_id") is not None
                ]

            if not order_ids:
                return {
                    "orders": [],
                    "pagination": {
                        "page": page,
                        "page_size": page_size,
                        "total_pages": total_pages,
                        "total_items": total_items,
                        "has_next": total_pages > 0 and page < total_pages,
                    },
                }

            with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(
                    _SQL_ORDER_DRILLDOWN_BY_IDS,
                    {"start": start, "end": end, "order_ids": order_ids},
                )
                orders = [dict(row) for row in cursor.fetchall()]

            order_pos = {order_id: idx for idx, order_id in enumerate(order_ids)}
            orders.sort(key=lambda row: order_pos.get(row.get("order_id"), 0))

            if len(orders) > MAX_ORDER_IDS:
                raise ValueError(
                    f"Too many orders ({len(orders)}). Narrow the date range."
                )

            group_ids = {row["order_id"] for row in orders if row.get("order_id") is not None}
            execution_map: Dict[Any, Dict[str, Any]] = {}
            order_to_match: Dict[Any, Any] = {}
            venue_by_order: Dict[Any, Any] = {}
            route_by_root_id: Dict[Any, Any] = {}
            side_by_root_id: Dict[Any, Any] = {}

            if group_ids:
                with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute(
                        """
                        SELECT
                            id,
                            group_id,
                            status_id,
                            route,
                            side_id,
                            network_fee_usd,
                            filled_value_usd,
                            created_at,
                            closed_at
                        FROM public.orders
                        WHERE (
                            (group_id IS NOT NULL AND group_id != 0 AND group_id = ANY(%(group_ids)s))
                            OR ((group_id IS NULL OR group_id = 0) AND id = ANY(%(group_ids)s))
                        )
                        AND status_id IN (5, 6);
                        """,
                        {"group_ids": list(group_ids)},
                    )
                    core_rows = [dict(row) for row in cursor.fetchall()]

                for row in core_rows:
                    if row.get("id") in group_ids:
                        route_by_root_id[row.get("id")] = row.get("route")
                        side_by_root_id[row.get("id")] = row.get("side_id")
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
                            SELECT
                                sell_order_id,
                                buy_order_id,
                                seller_liquidity_source,
                                buyer_liquidity_source,
                                filled_value_usd
                            FROM public.matches
                            WHERE (sell_order_id = ANY(%(order_ids)s)
                               OR buy_order_id = ANY(%(order_ids)s))
                              AND status IN (5, 6)
                              AND date >= %(start)s
                              AND date < %(end)s;
                            """,
                            {
                                "order_ids": list(order_to_match.keys()),
                                "start": start,
                                "end": end,
                            },
                        )
                        venue_volume_by_match: Dict[Any, Dict[int, float]] = {}
                        for row in cursor.fetchall():
                            sell_order_id = row.get("sell_order_id")
                            buy_order_id = row.get("buy_order_id")
                            if sell_order_id in order_to_match:
                                order_id = sell_order_id
                            elif buy_order_id in order_to_match:
                                order_id = buy_order_id
                            else:
                                continue
                            match_id = order_to_match.get(order_id)
                            if match_id is None:
                                continue
                            if order_id == buy_order_id:
                                venue_id = row.get("seller_liquidity_source")
                            else:
                                venue_id = row.get("buyer_liquidity_source")
                            if venue_id in (None, 0):
                                continue
                            match_usd = float(row.get("filled_value_usd") or 0)
                            if match_usd <= 0:
                                continue
                            per_match = venue_volume_by_match.setdefault(match_id, {})
                            per_match[venue_id] = per_match.get(venue_id, 0.0) + match_usd
                        venue_by_order = {}
                        for match_id, volumes in venue_volume_by_match.items():
                            if not volumes:
                                continue
                            dom_venue_id = max(volumes.items(), key=lambda item: item[1])[0]
                            venue_name = VENUE_MAP.get(dom_venue_id, "Unknown")
                            if venue_name == "UNDEFINED":
                                venue_name = "Unknown"
                            venue_by_order[match_id] = {
                                "venue": venue_name,
                                "venue_id": dom_venue_id,
                            }

            merged_orders: List[Dict[str, Any]] = []
            for row in orders:
                match_id = row.get("order_id")
                core_row = execution_map.get(match_id)
                if not core_row or core_row.get("status_id") is None:
                    continue
                row["status"] = core_row.get("status_id")
                row["network_fee_usd"] = core_row.get("network_fee_usd", 0.0)
                row["fee"] = row["network_fee_usd"]
                row["exec_out_usd"] = core_row.get("exec_out_usd")
                row["fee_usd"] = row.get("network_fee_usd", 0.0)
                venue_info = venue_by_order.get(match_id)
                row["venue"] = venue_info.get("venue") if venue_info else "Unknown"
                row["venue_id"] = venue_info.get("venue_id") if venue_info else None
                asset_in = row.get("asset_in")
                asset_out = row.get("asset_out")
                row["pair"] = (
                    f"{asset_in}-{asset_out}" if asset_in and asset_out else None
                )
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

                gross_est_out = _to_decimal(row.get("gross_est_out"))
                user_est_out = _to_decimal(row.get("user_est_out"))
                solver_fee_out = _to_decimal(row.get("solver_fee_out"))
                solver_fee_out, solver_fee_pct = _compute_solver_fee(
                    gross_est_out,
                    user_est_out,
                    solver_fee_out,
                )

                row["gross_est_out"] = gross_est_out
                row["solver_fee_out"] = solver_fee_out
                row["solver_fee_pct"] = solver_fee_pct

                merged_orders.append(row)
            venue_filter = venue.strip().lower() if venue else None
            max_latency_value = int(max_latency) if max_latency is not None else None

            filtered_orders: List[Dict[str, Any]] = []
            for row in merged_orders:
                if venue_filter:
                    venue_value = (row.get("venue") or row.get("venue_id") or "").lower()
                    if venue_filter not in venue_value:
                        continue
                if max_latency_value is not None:
                    latency = row.get("latency_ms")
                    latency_value = None if latency is None else float(latency)
                    if latency_value is None or latency_value > max_latency_value:
                        continue
                filtered_orders.append(row)

            if sort_field in {"venue", "latency_ms"}:
                def to_number(value: Any) -> Optional[float]:
                    try:
                        if value is None:
                            return None
                        return float(value)
                    except (TypeError, ValueError):
                        return None

                def get_sort_value(row: Dict[str, Any]) -> Any:
                    if sort_field == "venue":
                        return row.get("venue") or row.get("venue_id")
                    return to_number(row.get("latency_ms"))

                filtered_orders.sort(
                    key=lambda r: (get_sort_value(r) is None, get_sort_value(r)),
                    reverse=(sort_direction == "desc"),
                )

            return {
                "orders": filtered_orders,
                "pagination": {
                    "page": page,
                    "page_size": page_size,
                    "total_pages": total_pages,
                    "total_items": total_items,
                    "has_next": total_pages > 0 and page < total_pages,
                },
            }
        except Exception:
            import traceback

            traceback.print_exc()
            raise
    finally:
        broker_pool.putconn(broker_conn)
        core_pool.putconn(core_conn)


def get_order_hops(root_id: int) -> List[Dict[str, Any]]:
    pools = get_pools()
    broker_pool = pools["broker_intents"]
    core_pool = pools["the_one_core"]
    broker_conn = broker_pool.getconn()
    core_conn = core_pool.getconn()
    try:
        try:
            leg_map: Dict[Any, str] = {}
            with broker_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(
                    """
                    SELECT orders_data
                    FROM public.enriched_quote_logs
                    WHERE group_order_id = %(root_id)s
                      AND status IN (5, 6)
                    ORDER BY created_at DESC
                    LIMIT 1;
                    """,
                    {"root_id": root_id},
                )
                broker_row = cursor.fetchone()
            orders_data = broker_row.get("orders_data") if broker_row else None
            if isinstance(orders_data, str):
                try:
                    orders_data = json.loads(orders_data)
                except json.JSONDecodeError:
                    orders_data = None
            if isinstance(orders_data, list):
                for item in orders_data:
                    if not isinstance(item, dict):
                        continue
                    leg_id = item.get("ID")
                    leg_from = item.get("From")
                    leg_to = item.get("To")
                    if leg_id is None or not leg_from or not leg_to:
                        continue
                    leg_map[leg_id] = f"{leg_from}-{leg_to}"

            with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(
                    """
                    SELECT
                        id,
                        group_id,
                        status_id,
                        side_id,
                        network_fee_usd,
                        filled_value_usd,
                        created_at,
                        closed_at
                    FROM public.orders
                    WHERE (id = %(root_id)s OR group_id = %(root_id)s)
                      AND status_id IN (5, 6)
                    ORDER BY created_at ASC;
                    """,
                    {"root_id": root_id},
                )
                core_rows = [dict(row) for row in cursor.fetchall()]

            if not core_rows:
                return []

            order_ids = [row.get("id") for row in core_rows if row.get("id") is not None]
            order_id_set = set(order_ids)
            venue_by_order: Dict[Any, Any] = {}
            if order_ids:
                with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute(
                        """
                        SELECT
                            sell_order_id,
                            buy_order_id,
                            seller_liquidity_source,
                            buyer_liquidity_source
                        FROM public.matches
                        WHERE (sell_order_id = ANY(%(order_ids)s)
                           OR buy_order_id = ANY(%(order_ids)s))
                          AND status IN (5, 6);
                        """,
                        {"order_ids": order_ids},
                    )
                    venue_names: Dict[Any, List[str]] = {}
                    venue_ids: Dict[Any, List[int]] = {}
                    for row in cursor.fetchall():
                        sell_order_id = row.get("sell_order_id")
                        buy_order_id = row.get("buy_order_id")
                        if sell_order_id in order_id_set:
                            venue_id = row.get("buyer_liquidity_source")
                            if venue_id in (None, 0):
                                venue_name = "Unknown"
                            else:
                                venue_name = ORDER_VENUE_MAP.get(
                                    venue_id,
                                    VENUE_MAP.get(venue_id, "Unknown"),
                                )
                            names = venue_names.setdefault(sell_order_id, [])
                            if venue_name not in names:
                                names.append(venue_name)
                            if venue_id not in (None, 0):
                                ids = venue_ids.setdefault(sell_order_id, [])
                                if venue_id not in ids:
                                    ids.append(venue_id)
                        if buy_order_id in order_id_set:
                            venue_id = row.get("seller_liquidity_source")
                            if venue_id in (None, 0):
                                venue_name = "Unknown"
                            else:
                                venue_name = ORDER_VENUE_MAP.get(
                                    venue_id,
                                    VENUE_MAP.get(venue_id, "Unknown"),
                                )
                            names = venue_names.setdefault(buy_order_id, [])
                            if venue_name not in names:
                                names.append(venue_name)
                            if venue_id not in (None, 0):
                                ids = venue_ids.setdefault(buy_order_id, [])
                                if venue_id not in ids:
                                    ids.append(venue_id)
                    venue_by_order = {}
                    venue_id_by_order: Dict[Any, Optional[int]] = {}
                    for order_id, names in venue_names.items():
                        known_names = [name for name in names if name != "Unknown"]
                        venue_by_order[order_id] = (
                            " + ".join(known_names) if known_names else "Unknown"
                        )
                        ids = venue_ids.get(order_id, [])
                        venue_id_by_order[order_id] = ids[0] if len(ids) == 1 else None

            hops: List[Dict[str, Any]] = []
            for row in core_rows:
                created_at = row.get("created_at")
                closed_at = row.get("closed_at")
                latency_ms = None
                if created_at and closed_at:
                    latency_ms = (closed_at - created_at).total_seconds() * 1000
                network_fee_usd = float(row.get("network_fee_usd") or 0)
                order_id = row.get("id")
                side_id = row.get("side_id")
                side_label = "ASK" if side_id == 1 else "BID" if side_id == 2 else "—"
                hop = {
                    "order_id": order_id,
                    "created_at": created_at,
                    "updated_at": closed_at,
                    "status": row.get("status_id"),
                    "pair": leg_map.get(order_id) or leg_map.get(str(order_id)),
                    "side_id": side_id,
                    "side": side_label,
                    "network_fee_usd": network_fee_usd,
                    "fee": network_fee_usd,
                    "fee_usd": network_fee_usd,
                    "exec_out_usd": float(row.get("filled_value_usd") or 0),
                    "venue": venue_by_order.get(order_id) or "Unknown",
                    "venue_id": venue_id_by_order.get(order_id),
                    "latency_ms": latency_ms,
                }
                hops.append(hop)

            hops.sort(
                key=lambda r: (r.get("created_at").timestamp() if r.get("created_at") else 0)
            )
            return hops
        except Exception:
            import traceback

            traceback.print_exc()
            raise
    finally:
        broker_pool.putconn(broker_conn)
        core_pool.putconn(core_conn)


def get_order_matches(order_id: int) -> Optional[List[Dict[str, Any]]]:
    pools = get_pools()
    core_pool = pools["the_one_core"]
    core_conn = core_pool.getconn()
    try:
        try:
            with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(
                    """
                    SELECT id, side_id, status_id
                    FROM public.orders
                    WHERE id = %(order_id)s
                    LIMIT 1;
                    """,
                    {"order_id": order_id},
                )
                order_row = cursor.fetchone()

            if not order_row:
                return None

            status_id = order_row.get("status_id")
            if status_id not in (5, 6):
                return []

            side_id = order_row.get("side_id")
            if side_id == OrderSide.ASK.value:
                side_clause = "m.sell_order_id = %(order_id)s"
            elif side_id == OrderSide.BID.value:
                side_clause = "m.buy_order_id = %(order_id)s"
            else:
                side_clause = "(m.sell_order_id = %(order_id)s OR m.buy_order_id = %(order_id)s)"

            query = f"""
                SELECT
                    m.id,
                    m.date AS created_at,
                    m.status,
                    m.price AS filled_price,
                    m.amount AS filled_amount,
                    m.filled_value_usd,
                    m.network_fee_usd,
                    m.sell_order_id,
                    m.buy_order_id,
                    m.seller_liquidity_source,
                    m.buyer_liquidity_source,
                    NULL::text AS external_order_id,
                    NULL::text AS tx_hash,
                    NULL::text AS error_message
                FROM public.matches m
                WHERE {side_clause}
                  AND m.status IN (5, 6)
                ORDER BY m.date ASC;
            """

            with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                cursor.execute(query, {"order_id": order_id})
                matches_rows = [dict(row) for row in cursor.fetchall()]

            matches: List[Dict[str, Any]] = []
            for row in matches_rows:
                if row.get("buy_order_id") == order_id:
                    venue_id = row.get("seller_liquidity_source")
                    side = "BUY"
                else:
                    venue_id = row.get("buyer_liquidity_source")
                    side = "SELL"
                if venue_id in (None, 0):
                    venue_name = "Unknown"
                else:
                    venue_name = ORDER_VENUE_MAP.get(
                        venue_id,
                        VENUE_MAP.get(venue_id, "Unknown"),
                    )
                matches.append(
                    {
                        "id": row.get("id"),
                        "created_at": row.get("created_at"),
                        "status": row.get("status"),
                        "filled_price": row.get("filled_price"),
                        "filled_amount": row.get("filled_amount"),
                        "filled_value_usd": row.get("filled_value_usd"),
                        "network_fee_usd": row.get("network_fee_usd"),
                        "venue_id": venue_id,
                        "venue": venue_name,
                        "side": side,
                        "external_order_id": row.get("external_order_id"),
                        "tx_hash": row.get("tx_hash"),
                        "error_message": row.get("error_message"),
                    }
                )

            return matches
        except Exception:
            import traceback

            traceback.print_exc()
            raise
    finally:
        core_pool.putconn(core_conn)

def get_order_detail(order_id: int) -> Dict[str, Any]:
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
            gross_est_out = _to_decimal(order_dict.get("gross_est_out"))
            user_est_out = _to_decimal(order_dict.get("user_est_out"))
            solver_fee_out = _to_decimal(order_dict.get("solver_fee_out"))
            solver_fee_out, solver_fee_pct = _compute_solver_fee(
                gross_est_out,
                user_est_out,
                solver_fee_out,
            )

            orders_data = order_dict.get("orders_data")
            if isinstance(orders_data, str):
                try:
                    orders_data = json.loads(orders_data)
                except json.JSONDecodeError:
                    orders_data = None
            if not isinstance(orders_data, list):
                orders_data = []

            quote_log_data = order_dict.get("quote_log_data")
            if isinstance(quote_log_data, str):
                try:
                    quote_log_data = json.loads(quote_log_data)
                except json.JSONDecodeError:
                    quote_log_data = None

            def _to_float(value: Any) -> Optional[float]:
                try:
                    if value is None:
                        return None
                    return float(value)
                except (TypeError, ValueError):
                    return None

            def _pick_first_number(item: Dict[str, Any], keys: List[str]) -> Optional[float]:
                for key in keys:
                    if key in item:
                        parsed = _to_float(item.get(key))
                        if parsed is not None:
                            return parsed
                return None

            route_legs: List[Dict[str, Any]] = []
            leg_map: Dict[Any, Dict[str, Any]] = {}
            for idx, item in enumerate(orders_data):
                if not isinstance(item, dict):
                    continue
                leg_id = item.get("ID")
                leg_side = item.get("OrderSide")
                filled_amount = _pick_first_number(item, ["FilledAmount", "FillAmount"])
                filled_value = _pick_first_number(item, ["FilledValue", "FillValue"])
                leg = {
                    "index": idx,
                    "hop_id": leg_id,
                    "from": item.get("From"),
                    "to": item.get("To"),
                    "from_id": item.get("FromID"),
                    "to_id": item.get("ToID"),
                    "side": leg_side,
                    "spend": _pick_first_number(item, ["Spend"]),
                    "unfilled": _pick_first_number(item, ["UnfilledAmount"]),
                    "filled_amount": filled_amount,
                    "filled_value": filled_value,
                    "est_out": _pick_first_number(
                        item,
                        [
                            "EstAmountOut",
                            "EstimateOut",
                            "EstimatedOut",
                            "TargetOut",
                            "ExpectedOut",
                            "HrEstAmountOut",
                        ],
                    ),
                }
                route_legs.append(leg)
                if leg_id is not None:
                    leg_map[leg_id] = leg
                    leg_map[str(leg_id)] = leg

            route_string = None
            if orders_data:
                first_from = orders_data[0].get("From") if isinstance(orders_data[0], dict) else None
                tos = [
                    item.get("To")
                    for item in orders_data
                    if isinstance(item, dict) and item.get("To")
                ]
                if first_from and tos:
                    route_string = f"{first_from}→" + "→".join(tos)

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

            # Combine data and calculate net_profit_usd
            exec_out = (
                float(order_dict["exec_out"]) if order_dict.get("exec_out") else 0
            )
            target_promise = (
                float(order_dict["target_promise"])
                if order_dict.get("target_promise")
                else 0
            )
            filled_ratio_value = (
                float(order_dict["filled_ratio"])
                if order_dict.get("filled_ratio") is not None
                else None
            )
            gross_est_amount = (
                float(order_dict["user_net_promise"])
                if order_dict.get("user_net_promise") is not None
                else None
            )
            if gross_est_amount is None:
                gross_est_adj = None
            elif filled_ratio_value is None:
                gross_est_adj = gross_est_amount
            else:
                gross_est_adj = gross_est_amount * filled_ratio_value
            exec_out_usd = float(core_stats.get("exec_out_usd") or 0)
            network_fee_usd = float(core_stats.get("network_fee_usd") or 0)
            
            # Calculate miss_pct and net_profit_usd
            miss_pct = None
            if gross_est_adj and gross_est_adj != 0:
                miss_pct = (gross_est_adj - exec_out) / gross_est_adj
            
            net_profit_usd = None
            if exec_out_usd and target_promise and exec_out and exec_out != 0:
                price_ratio = exec_out_usd / exec_out
                net_profit_usd = exec_out_usd - (target_promise * price_ratio) - network_fee_usd

            hops = get_order_hops(order_id)
            for hop in hops:
                hop_id = hop.get("order_id")
                leg = leg_map.get(hop_id)
                if not leg:
                    continue
                leg_side = leg.get("side")
                if not hop.get("side") or hop.get("side") == "—":
                    if leg_side:
                        hop["side"] = leg_side
                        if hop.get("side_id") is None:
                            hop["side_id"] = 1 if leg_side == "ASK" else 2 if leg_side == "BID" else None
                exec_out = None
                if leg_side == "BID":
                    exec_out = leg.get("filled_amount")
                elif leg_side == "ASK":
                    exec_out = leg.get("filled_value")
                if exec_out is not None:
                    hop["exec_out"] = exec_out
                if leg.get("est_out") is not None:
                    hop["raw_est"] = leg.get("est_out")
                if leg.get("unfilled") is not None:
                    hop["unfilled"] = leg.get("unfilled")
                if (
                    hop.get("raw_est") is not None
                    and hop.get("exec_out") is not None
                    and hop.get("raw_est") != 0
                ):
                    hop["miss_pct"] = (hop["raw_est"] - hop["exec_out"]) / hop["raw_est"]

            hop_ids = [hop.get("order_id") for hop in hops if hop.get("order_id") is not None]
            matches_by_hop: Dict[int, List[Dict[str, Any]]] = {
                int(hop_id): [] for hop_id in hop_ids if hop_id is not None
            }
            if hop_ids:
                with core_conn.cursor(cursor_factory=RealDictCursor) as cursor:
                    cursor.execute(
                        """
                        SELECT
                            m.id,
                            m.date AS created_at,
                            m.status,
                            m.price AS filled_price,
                            m.amount AS filled_amount,
                            m.filled_value_usd,
                            m.network_fee_usd,
                            m.sell_order_id,
                            m.buy_order_id,
                            m.seller_liquidity_source,
                            m.buyer_liquidity_source
                        FROM public.matches m
                        WHERE (m.sell_order_id = ANY(%(order_ids)s)
                           OR m.buy_order_id = ANY(%(order_ids)s))
                          AND m.status IN (5, 6)
                        ORDER BY m.date ASC;
                        """,
                        {"order_ids": hop_ids},
                    )
                    match_rows = [dict(row) for row in cursor.fetchall()]
                for row in match_rows:
                    sell_order_id = row.get("sell_order_id")
                    buy_order_id = row.get("buy_order_id")
                    related: List[tuple[int, str, Any]] = []
                    if sell_order_id in matches_by_hop:
                        related.append((sell_order_id, "SELL", row.get("buyer_liquidity_source")))
                    if buy_order_id in matches_by_hop:
                        related.append((buy_order_id, "BUY", row.get("seller_liquidity_source")))
                    for hop_id, side, venue_id in related:
                        if venue_id in (None, 0):
                            venue_name = "Unknown"
                        else:
                            venue_name = ORDER_VENUE_MAP.get(
                                venue_id,
                                VENUE_MAP.get(venue_id, "Unknown"),
                            )
                            if venue_name == "UNDEFINED":
                                venue_name = "Unknown"
                        matches_by_hop[hop_id].append(
                            {
                                "id": row.get("id"),
                                "created_at": row.get("created_at"),
                                "status": row.get("status"),
                                "filled_price": row.get("filled_price"),
                                "filled_amount": row.get("filled_amount"),
                                "filled_value_usd": row.get("filled_value_usd"),
                                "network_fee_usd": row.get("network_fee_usd"),
                                "venue_id": venue_id,
                                "venue": venue_name,
                                "side": side,
                                "sell_order_id": sell_order_id,
                                "buy_order_id": buy_order_id,
                                "seller_liquidity_source": row.get("seller_liquidity_source"),
                                "buyer_liquidity_source": row.get("buyer_liquidity_source"),
                            }
                        )

            hop_matches: List[Dict[str, Any]] = []
            for hop in hops:
                hop_id = hop.get("order_id")
                if hop_id is None:
                    continue
                hop_matches.append(
                    {"order_id": hop_id, "matches": matches_by_hop.get(int(hop_id), [])}
                )
            tree = {"hops": hops, "hop_matches": hop_matches}

            flat_matches: List[Dict[str, Any]] = []
            for entry in hop_matches:
                for match in entry.get("matches") or []:
                    flat_matches.append(
                        {
                            "created_at": match.get("created_at"),
                            "venue": match.get("venue"),
                            "filled_price": match.get("filled_price"),
                            "filled_amount": match.get("filled_amount"),
                            "side": match.get("side"),
                            "network_fee_usd": match.get("network_fee_usd"),
                        }
                    )

            flat_matches.sort(
                key=lambda m: (m.get("created_at") is None, m.get("created_at"))
            )

            details_v2 = {
                "intent": {
                    "log_id": order_dict.get("log_id"),
                    "group_order_id": order_dict.get("id"),
                    "asset_in": order_dict.get("asset_in"),
                    "asset_out": order_dict.get("asset_out"),
                    "pair": order_dict.get("pair"),
                    "status": order_dict.get("status"),
                    "created_at": order_dict.get("created_at"),
                    "updated_at": order_dict.get("updated_at"),
                },
                "quote_log_data": quote_log_data,
                "orders_data": orders_data,
                "route": {
                    "string": route_string,
                    "legs": route_legs,
                },
                "hops": [
                    {
                        **hop,
                        "matches": matches_by_hop.get(
                            int(hop.get("order_id")), []
                        )
                        if hop.get("order_id") is not None
                        else [],
                    }
                    for hop in hops
                ],
            }
            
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
                    "exec_fact": exec_out if exec_out else None,
                    "exec_out_usd": exec_out_usd if exec_out_usd else None,
                    "exec_fact_usd": exec_out_usd if exec_out_usd else None,
                    "filled_ratio": float(order_dict["filled_ratio"])
                    if order_dict.get("filled_ratio")
                    else None,
                    "gross_est_out": gross_est_out,
                    "solver_fee_out": solver_fee_out,
                    "solver_fee_pct": solver_fee_pct,
                    "miss_pct": miss_pct,
                    "net_profit_usd": net_profit_usd,
                    "network_fee_usd": network_fee_usd if network_fee_usd else None,
                },
                "matches": flat_matches,
                "tree": tree,
                "details_v2": details_v2,
            }
            
        except Exception:
            import traceback
            traceback.print_exc()
            raise
    finally:
        broker_pool.putconn(broker_conn)
        core_pool.putconn(core_conn)

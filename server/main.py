import math
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

from server.constants import (
    ANOMALY_LATENCY_MS_THRESHOLD,
    ANOMALY_MISS_ABS_THRESHOLD,
    ANOMALY_NEGATIVE_PROFIT_ENABLED,
    OUR_SOLVER_ID,
)
from server.routers import reports
from server.services.analytics import (
    get_all_orders,
    get_order_detail,
    get_order_matches,
    get_order_hops,
    get_pair_orders,
    get_pair_venues,
    get_pairs_metrics,
    get_lost_deals,
    get_lost_deals_deep_dive,
    get_lost_deals_routes,
    get_venues_compare,
    get_venues_summary,
)
from server.schemas import (
    OrdersAllResponse,
    OrderDetailResponse,
    OrderMatchesResponse,
    OrdersResponse,
    PairVenuesResponse,
    PairsResponse,
    LostDealsDeepDiveResponse,
    LostDealsRoutesResponse,
    LostDealsResponse,
    VenuesCompareResponse,
    VenuesResponse,
)

app = FastAPI(title="TheOne Solver Analytics Suite API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

router_v4 = APIRouter(prefix="/api/v4")


def _index_by_pair(rows: List[Dict[str, Any]]) -> Dict[str, Dict[str, Any]]:
    indexed: Dict[str, Dict[str, Any]] = {}
    for row in rows:
        key = f"{row['asset_in']}->{row['asset_out']}"
        indexed[key] = row
    return indexed


def _clamp_limit(limit: int) -> int:
    if limit < 1:
        return 1
    if limit > 100:
        return 100
    return limit


def _merge_pair_metrics(
    period_a: List[Dict[str, Any]],
    period_b: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    period_a_map = _index_by_pair(period_a)
    period_b_map = _index_by_pair(period_b)
    keys = sorted(set(period_a_map.keys()) | set(period_b_map.keys()))
    merged: List[Dict[str, Any]] = []
    for key in keys:
        base = period_a_map.get(key)
        cur = period_b_map.get(key)
        merged.append(
            {
                "pair_key": key,
                "asset_in": cur["asset_in"] if cur else base["asset_in"],
                "asset_out": cur["asset_out"] if cur else base["asset_out"],
                "period_a": base,
                "period_b": cur,
                # Compare delta is Period B - Period A.
                "delta": {
                    "neg_rate": (cur["neg_rate"] - base["neg_rate"])
                    if cur and base
                    else None,
                    "miss_p90": (cur["miss_p90"] - base["miss_p90"])
                    if cur and base
                    else None,
                    "miss_w_mean": (cur["miss_w_mean"] - base["miss_w_mean"])
                    if cur and base
                    else None,
                    "p90_latency": (cur["p90_latency"] - base["p90_latency"])
                    if cur
                    and base
                    and cur["p90_latency"] is not None
                    and base["p90_latency"] is not None
                    else None,
                    "total_orders": (cur["total_orders"] - base["total_orders"])
                    if cur and base
                    else None,
                    "dominant_venue_share": (
                        cur["dominant_venue_share"] - base["dominant_venue_share"]
                    )
                    if cur
                    and base
                    and cur.get("dominant_venue_share") is not None
                    and base.get("dominant_venue_share") is not None
                    else None,
                },
            }
        )
    return merged


@router_v4.get("/pairs", response_model=PairsResponse)
def get_pairs(
    period_a_start: datetime = Query(...),
    period_a_end: datetime = Query(...),
    period_b_start: Optional[datetime] = Query(None),
    period_b_end: Optional[datetime] = Query(None),
) -> Dict[str, Any]:
    period_a = get_pairs_metrics(period_a_start, period_a_end)
    period_b = (
        get_pairs_metrics(period_b_start, period_b_end)
        if period_b_start and period_b_end
        else []
    )
    metric_semantics = {
        "miss_p90": {
            "unit": "ratio",
            "better": "lower",
            "description": "P90 of (Gross_Est_Adj - Exec_Fact) / Gross_Est_Adj.",
        },
        "miss_w_mean": {
            "unit": "ratio",
            "better": "lower",
            "description": "Weighted mean of (Gross_Est_Adj - Exec_Fact) / Gross_Est_Adj.",
        },
        "neg_rate": {
            "unit": "ratio",
            "better": "lower",
            "description": "Computed in analytics.get_pairs_metrics (raw).",
        },
        "p90_latency": {
            "unit": "ms",
            "better": "lower",
            "description": "P90 latency v0 (orders.created_at -> orders.closed_at) in ms.",
        },
        "net_profit_usd": {
            "unit": "usd",
            "better": "higher",
            "description": "(Exec_Out_USD - (User_Promise_USD * Filled_Ratio)) - Network_Fee_USD.",
        },
    }
    display_semantics = {
        "miss_p90": {
            "transform": "negate",
            "better": "higher",
            "description": "P90 of (Exec_Fact - Gross_Est_Adj) / Gross_Est_Adj.",
        },
        "miss_w_mean": {
            "transform": "negate",
            "better": "higher",
            "description": "Weighted mean of (Exec_Fact - Gross_Est_Adj) / Gross_Est_Adj.",
        },
        "p90_latency": {
            "unit": "ms",
            "description": "Display latency in ms (rounded).",
        },
    }
    anomaly_thresholds = {
        "miss_abs_threshold": ANOMALY_MISS_ABS_THRESHOLD,
        "latency_ms_threshold": ANOMALY_LATENCY_MS_THRESHOLD,
        "negative_profit_enabled": ANOMALY_NEGATIVE_PROFIT_ENABLED,
    }
    baseline_contract = {
        "compare_delta": "Period B - Period A",
        "period_a": "Baseline",
        "period_b": "Current",
        "note": (
            "All raw metrics are computed by analytics.get_pairs_metrics; "
            "UI may apply display_semantics transforms."
        ),
    }
    filled_ratio_definition = {
        "id": "filled_ratio_v1",
        "formula": "(Spend - UnfilledAmount) / Spend",
        "source": "broker_intents.enriched_quote_logs.orders_data (execution legs)",
        "note": (
            "Used to adjust gross estimate to filled portion: "
            "gross_est_adj = hr_est_amount_out * filled_ratio"
        ),
    }
    dominant_venue_definition = {
        "id": "dominant_venue_v1",
        "source": "the_one_core.matches.filled_value_usd",
        "venue_id_rule": (
            "COALESCE(NULLIF(seller_liquidity_source,0), NULLIF(buyer_liquidity_source,0), 0); "
            "map 0/NULL to UNKNOWN"
        ),
        "note": "Computed per pair per period; uses match volume aggregation.",
    }
    dominant_venue_share_definition = {
        "id": "dominant_venue_share_v1",
        "formula": "dominant_volume_usd / total_match_volume_usd",
        "note": "Compare delta uses baseline_contract (Period B - Period A).",
    }
    fee_room_definition = {
        "id": "fee_room_v1",
        "solver_id": OUR_SOLVER_ID,
        "scope": "Lost deals only: maker != solver_id (broker_intents.ni_tx_swap_stat).",
        "our_price": "last_success_quot_est_amount_out",
        "winner_price": "amount_out",
        "gap_abs": "winner_price - our_price",
        "gap_percent": "((winner_price - our_price) / our_price) * 100",
        "original_fee": "hr_fee from quote_list_log entry with max hr_amount_out (success only).",
        "required_fee": "original_fee - gap_abs",
        "is_winnable": "required_fee > 0",
        "units": "percent",
        "rounding": "3 decimals",
    }
    latency_definition = {
        "id": "latency_v0",
        "start": "the_one_core.orders.created_at",
        "end": "the_one_core.orders.closed_at",
        "fallback_end": "updated_at (temporary UI fallback only if closed_at missing in payload)",
        "unit": "ms",
        "note": "Latency V0 (orders.created_at -> orders.closed_at).",
    }
    venues_definition = {
        "population": "Solver orders from broker_intents.enriched_quote_logs (status 5/6, numeric group_order_id).",
        "matches": "Executed matches only: the_one_core.matches.status IN (5, 6).",
        "total_orders": "Distinct solver orders (group_order_id) contributing to each venue.",
        "match_count": "Executed matches count for solver-linked core orders.",
        "volume_usd": "Sum of matches.filled_value_usd for executed solver-linked matches.",
        "p90_latency": "P90 of core orders latency (created_at -> closed_at) for solver-linked orders.",
    }
    return {
        "period_a": period_a,
        "period_b": period_b,
        "pairs": _merge_pair_metrics(period_a, period_b),
        "meta": {
            "metric_semantics": metric_semantics,
            "display_semantics": display_semantics,
            "anomaly_thresholds": anomaly_thresholds,
            "baseline_contract": baseline_contract,
            "filled_ratio_definition": filled_ratio_definition,
            "latency_definition": latency_definition,
            "dominant_venue_definition": dominant_venue_definition,
            "dominant_venue_share_definition": dominant_venue_share_definition,
            "fee_room_definition": fee_room_definition,
        },
    }


@router_v4.get("/lost-deals", response_model=LostDealsResponse)
def get_lost_deals_endpoint(
    period_start: datetime = Query(...),
    period_end: datetime = Query(...),
    limit: int = Query(200),
    offset: int = Query(0),
    asset_in: Optional[str] = Query(None),
    asset_out: Optional[str] = Query(None),
    asset_in_chain: Optional[str] = Query(None),
    asset_out_chain: Optional[str] = Query(None),
    sort_by: str = Query("time"),
    sort_dir: str = Query("desc"),
    mode: str = Query("standard"),
) -> Dict[str, Any]:
    limit = max(1, min(limit, 1000))
    offset = max(0, offset)
    sort_by = sort_by.lower() if sort_by else "time"
    sort_dir = sort_dir.lower() if sort_dir else "desc"
    if sort_by not in {"time", "volume", "gap"}:
        sort_by = "time"
    if sort_dir not in {"asc", "desc"}:
        sort_dir = "desc"
    mode = mode.lower() if mode else "standard"
    if mode not in {"standard", "anomaly"}:
        mode = "standard"
    data = get_lost_deals(
        period_start,
        period_end,
        limit=limit,
        offset=offset,
        asset_in=asset_in,
        asset_out=asset_out,
        asset_in_chain=asset_in_chain,
        asset_out_chain=asset_out_chain,
        sort_by=sort_by,
        sort_dir=sort_dir,
        mode=mode,
    )
    total_items = data.get("total", 0)
    total_pages = math.ceil(total_items / limit) if limit else 1
    page = (offset // limit) + 1
    return {
        "deals": data.get("deals", []),
        "pagination": {
            "page": page,
            "page_size": limit,
            "total_pages": total_pages,
            "total_items": total_items,
            "has_next": (offset + limit) < total_items,
        },
        "summary": data.get("summary"),
    }


@router_v4.get(
    "/analytics/lost-deals/routes",
    response_model=LostDealsRoutesResponse,
)
def get_lost_deals_routes_endpoint(
    period: int = Query(3, ge=1, le=90),
    chain_in: Optional[str] = Query(None),
    chain_out: Optional[str] = Query(None),
    competitor: Optional[str] = Query(None),
) -> Dict[str, Any]:
    period_end = datetime.now(timezone.utc)
    period_start = period_end - timedelta(days=period)
    competitor_key = (competitor or "").strip() or None
    routes = get_lost_deals_routes(
        period_start,
        period_end,
        chain_in=chain_in,
        chain_out=chain_out,
        competitor=competitor_key,
    )
    return {
        "period": {"start": period_start, "end": period_end},
        "routes": routes,
    }


@router_v4.get(
    "/analytics/lost-deals/deep-dive",
    response_model=LostDealsDeepDiveResponse,
)
def get_lost_deals_deep_dive_endpoint(
    period_start: datetime = Query(...),
    period_end: datetime = Query(...),
    asset_in: Optional[str] = Query(None),
    asset_out: Optional[str] = Query(None),
    asset_in_chain: Optional[str] = Query(None),
    asset_out_chain: Optional[str] = Query(None),
    group_by: str = Query("bucket"),
) -> Dict[str, Any]:
    if not asset_in or not asset_out or not asset_in_chain or not asset_out_chain:
        raise HTTPException(
            status_code=400,
            detail="asset_in, asset_out, asset_in_chain, and asset_out_chain are required.",
        )
    group_by = group_by.lower() if group_by else "bucket"
    if group_by not in {"bucket", "competitor"}:
        raise HTTPException(status_code=400, detail="group_by must be bucket or competitor")

    rows = get_lost_deals_deep_dive(
        period_start,
        period_end,
        asset_in=asset_in,
        asset_out=asset_out,
        asset_in_chain=asset_in_chain,
        asset_out_chain=asset_out_chain,
        group_by=group_by,
    )
    groups: Dict[str, Any] = {}
    for row in rows:
        key = row.get("group_key")
        if not key:
            continue
        count_value = int(row.get("count") or 0)
        groups[str(key)] = {
            "count": count_value,
            "total_volume_usd": row.get("total_volume_usd"),
            "weighted_mean_gap": row.get("weighted_mean_gap"),
            "avg_risk_p90": row.get("avg_risk_p90"),
            "winnable_vol_usd": row.get("winnable_vol_usd"),
            "min_gap": row.get("min_gap"),
            "max_gap": row.get("max_gap"),
            "low_data": count_value < 10,
        }
    return {
        "group_by": group_by,
        "asset_in": asset_in,
        "asset_out": asset_out,
        "asset_in_chain": asset_in_chain,
        "asset_out_chain": asset_out_chain,
        "groups": groups,
    }


@router_v4.get("/debug/routes")
def debug_routes() -> List[Dict[str, Any]]:
    routes: List[Dict[str, Any]] = []
    for route in app.routes:
        methods = sorted(route.methods) if getattr(route, "methods", None) else []
        routes.append({"path": route.path, "name": route.name, "methods": methods})
    return routes


@router_v4.get("/pairs/{pair_key}/venues", response_model=PairVenuesResponse)
def get_pair_venue_breakdown(
    pair_key: str,
    period_start: datetime = Query(...),
    period_end: datetime = Query(...),
    debug: bool = Query(False),
    limit: int = Query(20),
) -> Dict[str, Any]:
    limit = _clamp_limit(limit)
    if "->" in pair_key:
        asset_in, asset_out = pair_key.split("->", 1)
    else:
        try:
            asset_in, asset_out = pair_key.split("-", 1)
        except ValueError:
            return {"pair_key": pair_key, "venues": []}

    venues, meta = get_pair_venues(
        asset_in, asset_out, period_start, period_end, debug, limit
    )
    response = {"pair_key": f"{asset_in}->{asset_out}", "venues": venues}
    if debug and meta is not None:
        response["meta"] = meta
    return response


@router_v4.get("/venues", response_model=VenuesResponse)
def get_venues_summary_endpoint(
    period_start: datetime = Query(...),
    period_end: datetime = Query(...),
    limit: int = Query(20),
) -> Dict[str, Any]:
    limit = _clamp_limit(limit)
    venues = get_venues_summary(period_start, period_end, limit)
    venues_definition = {
        "population": "Solver orders from broker_intents.enriched_quote_logs (status 5/6, numeric group_order_id).",
        "matches": "Executed matches only: the_one_core.matches.status IN (5, 6).",
        "total_orders": "Distinct solver orders (group_order_id) contributing to each venue.",
        "match_count": "Executed matches count for solver-linked core orders.",
        "volume_usd": "Sum of matches.filled_value_usd for executed solver-linked matches.",
        "p90_latency": "P90 of core orders latency (created_at -> closed_at) for solver-linked orders.",
    }
    return {
        "period": {"start": period_start, "end": period_end},
        "venues": venues,
        "meta": {"venues_definition": venues_definition},
    }


@router_v4.get("/venues/compare", response_model=VenuesCompareResponse)
def get_venues_compare_endpoint(
    period_a_start: datetime = Query(...),
    period_a_end: datetime = Query(...),
    period_b_start: datetime = Query(...),
    period_b_end: datetime = Query(...),
    limit: int = Query(20),
) -> Dict[str, Any]:
    limit = _clamp_limit(limit)
    venues = get_venues_compare(
        period_a_start, period_a_end, period_b_start, period_b_end, limit
    )
    baseline_contract = {
        "compare_delta": "Period B - Period A",
        "period_a": "Baseline",
        "period_b": "Current",
    }
    latency_definition = {
        "id": "latency_v0",
        "start": "the_one_core.orders.created_at",
        "end": "the_one_core.orders.closed_at",
        "fallback_end": "updated_at (temporary UI fallback only if closed_at missing in payload)",
        "unit": "ms",
        "note": "Latency V0 (orders.created_at -> orders.closed_at).",
    }
    venues_definition = {
        "population": "Solver orders from broker_intents.enriched_quote_logs (status 5/6, numeric group_order_id).",
        "matches": "Executed matches only: the_one_core.matches.status IN (5, 6).",
        "total_orders": "Distinct solver orders (group_order_id) contributing to each venue.",
        "match_count": "Executed matches count for solver-linked core orders.",
        "volume_usd": "Sum of matches.filled_value_usd for executed solver-linked matches.",
        "p90_latency": "P90 of core orders latency (created_at -> closed_at) for solver-linked orders.",
    }
    return {
        "period_a": {"start": period_a_start, "end": period_a_end},
        "period_b": {"start": period_b_start, "end": period_b_end},
        "venues": venues,
        "meta": {
            "baseline_contract": baseline_contract,
            "latency_definition": latency_definition,
            "venues_definition": venues_definition,
        },
    }


@router_v4.get("/orders", response_model=OrdersAllResponse)
def get_orders(
    start: Optional[datetime] = Query(None),
    end: Optional[datetime] = Query(None),
    page: int = Query(1),
    page_size: int = Query(50),
    sort: str = Query("time_desc"),
    pair: Optional[str] = Query(None),
    pair_slug: Optional[str] = Query(None, description="Format: ASSETIN-ASSETOUT"),
    venue: Optional[str] = Query(None),
    min_miss: Optional[float] = Query(None),
    max_latency: Optional[int] = Query(None),
) -> Dict[str, Any]:
    if not start or not end:
        now = datetime.utcnow()
        start = now - timedelta(days=3)
        end = now
    if page < 1:
        page = 1
    if page_size < 1:
        page_size = 1
    if page_size > 200:
        page_size = 200
    try:
        return get_all_orders(
            start=start,
            end=end,
            page=page,
            page_size=page_size,
            sort=sort,
            pair=pair,
            pair_slug=pair_slug,
            venue=venue,
            min_miss=min_miss,
            max_latency=max_latency,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@router_v4.get("/orders/all", response_model=OrdersAllResponse)
def get_orders_all(
    start: Optional[datetime] = Query(None),
    end: Optional[datetime] = Query(None),
    page: int = Query(1),
    page_size: int = Query(50),
    sort: str = Query("time_desc"),
    pair: Optional[str] = Query(None),
    venue: Optional[str] = Query(None),
    min_miss: Optional[float] = Query(None),
    max_latency: Optional[int] = Query(None),
) -> Dict[str, Any]:
    return get_orders(
        start=start,
        end=end,
        page=page,
        page_size=page_size,
        sort=sort,
        pair=pair,
        venue=venue,
        min_miss=min_miss,
        max_latency=max_latency,
    )


@router_v4.get("/orders/{root_id}/hops", response_model=OrdersResponse)
def get_order_hops_endpoint(root_id: int) -> Dict[str, Any]:
    orders = get_order_hops(root_id)
    return {"orders": orders}


@router_v4.get(
    "/orders/{order_id}/matches",
    response_model=OrderMatchesResponse,
    response_model_exclude_none=True,
)
def get_order_matches_endpoint(order_id: int) -> Dict[str, Any]:
    matches = get_order_matches(order_id)
    if matches is None:
        raise HTTPException(status_code=404, detail=f"Order {order_id} not found")
    return {"order_id": order_id, "matches": matches}


@router_v4.get(
    "/orders/{order_id}",
    response_model=OrderDetailResponse,
    response_model_exclude_none=True,
)
def get_single_order_detail(order_id: int) -> Dict[str, Any]:
    """
    Get detailed forensic analysis for a single order.
    Uses hybrid join to link Intent (enriched_quote_logs) with Execution (orders).
    Returns financial metrics including net_profit_usd and venue-mapped matches.
    """
    detail = get_order_detail(order_id)
    if not detail or ("error" in detail):
        return {
            "error": detail.get("error", f"Order {order_id} not found in enriched_quote_logs"),
            "fallback": detail.get("fallback_info")
        }
    return detail


@router_v4.get("/order/{order_id}")
def get_order(order_id: int) -> Dict[str, Any]:
    detail = get_order_detail(order_id)
    if not detail or ("error" in detail):
        return {
            "error": detail.get("error", f"Order {order_id} not found in enriched_quote_logs"),
            "fallback": detail.get("fallback_info"),
        }
    return detail


app.include_router(router_v4)
app.include_router(reports.router, prefix="/api/v4/reports", tags=["Reports"])


@app.get("/health")
def health_check() -> dict:
    return {"status": "ok"}

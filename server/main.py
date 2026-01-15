from datetime import datetime, timedelta
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, FastAPI, Query
from fastapi.middleware.cors import CORSMiddleware

from server.services.analytics import get_order_detail, get_pair_orders, get_pairs_metrics
from server.schemas import OrdersResponse, PairsResponse

app = FastAPI(title="TheOne Solver Analytics Suite API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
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


def _merge_pair_metrics(
    current: List[Dict[str, Any]],
    baseline: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    current_map = _index_by_pair(current)
    baseline_map = _index_by_pair(baseline)
    keys = sorted(set(current_map.keys()) | set(baseline_map.keys()))
    merged: List[Dict[str, Any]] = []
    for key in keys:
        cur = current_map.get(key)
        base = baseline_map.get(key)
        merged.append(
            {
                "pair_key": key,
                "asset_in": cur["asset_in"] if cur else base["asset_in"],
                "asset_out": cur["asset_out"] if cur else base["asset_out"],
                "period_a": cur,
                "period_b": base,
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
                    if cur and base and cur["p90_latency"] is not None and base["p90_latency"] is not None
                    else None,
                    "total_orders": (cur["total_orders"] - base["total_orders"])
                    if cur and base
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
    return {
        "period_a": period_a,
        "period_b": period_b,
        "pairs": _merge_pair_metrics(period_a, period_b),
    }


@router_v4.get("/orders", response_model=OrdersResponse)
def get_orders(
    pair_slug: str = Query(..., description="Format: ASSETIN-ASSETOUT"),
    start: Optional[datetime] = Query(None),
    end: Optional[datetime] = Query(None),
) -> Dict[str, Any]:
    try:
        asset_in, asset_out = pair_slug.split("-", 1)
    except ValueError:
        return {"error": "Invalid pair_slug format"}

    if not start or not end:
        now = datetime.utcnow()
        start = now - timedelta(days=3)
        end = now

    orders = get_pair_orders(asset_in, asset_out, start, end)
    return {"orders": orders}


@router_v4.get("/orders/{order_id}")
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


@app.get("/health")
def health_check() -> dict:
    return {"status": "ok"}

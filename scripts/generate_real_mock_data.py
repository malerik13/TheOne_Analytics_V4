from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path
from typing import Any, Dict, List

from server.services.analytics import (
    get_all_orders,
    get_lost_deals,
    get_order_detail,
    get_pair_venues,
    get_pairs_metrics,
    get_venues_summary,
)

OUTPUT_PATH = Path("client/src/mock/data/realMockData.json")
MAX_ORDERS = 5000
MAX_LOST_DEALS = 12000
ORDER_DETAILS_SAMPLE = 0
EXTRA_ORDER_DETAIL_IDS = [115488]
PAIR_VENUES_TOP = 200


def to_jsonable(value: Any) -> Any:
    if isinstance(value, datetime):
        if value.tzinfo is None:
            value = value.replace(tzinfo=timezone.utc)
        return value.isoformat()
    if isinstance(value, Decimal):
        return float(value)
    if isinstance(value, dict):
        return {str(k): to_jsonable(v) for k, v in value.items()}
    if isinstance(value, (list, tuple, set)):
        return [to_jsonable(v) for v in value]
    return value


def num(v: Any, default: float = 0.0) -> float:
    try:
        if v is None:
            return default
        return float(v)
    except Exception:
        return default


def normalize_pair_row(row: Dict[str, Any]) -> Dict[str, Any]:
    r = to_jsonable(dict(row))
    miss_p90 = num(r.get("miss_p90"))
    miss_w_mean = num(r.get("miss_w_mean"))
    latency = num(r.get("p90_latency"), default=0.0)
    reasons: List[str] = []
    if abs(miss_p90) > 0.01:
        reasons.append("Miss P90 > 1%")
    if abs(miss_w_mean) > 0.01:
        reasons.append("Miss W-Mean > 1%")
    if latency > 15000:
        reasons.append("Latency > 15000ms")
    r["is_anomaly"] = len(reasons) > 0
    r["anomaly_reasons"] = reasons

    # Guardrails against outliers in demo while keeping realistic dynamics.
    if abs(miss_p90) > 0.05:
        r["miss_p90"] = 0.05 if miss_p90 > 0 else -0.05
    if abs(miss_w_mean) > 0.05:
        r["miss_w_mean"] = 0.05 if miss_w_mean > 0 else -0.05
    return r


def normalize_rows(rows: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    return [to_jsonable(dict(row)) for row in rows]


def fetch_orders(start: datetime, end: datetime) -> List[Dict[str, Any]]:
    page = 1
    page_size = 200
    all_rows: List[Dict[str, Any]] = []

    while True:
        payload = get_all_orders(
            start=start,
            end=end,
            page=page,
            page_size=page_size,
            sort="time_desc",
        )
        rows = payload.get("orders") or []
        all_rows.extend(rows)

        pagination = payload.get("pagination") or {}
        total_pages = int(pagination.get("total_pages") or 0)
        if total_pages <= 0 or page >= total_pages:
            break
        if len(all_rows) >= MAX_ORDERS:
            break
        page += 1

    return normalize_rows(all_rows[:MAX_ORDERS])


def fetch_lost_deals_mode(start: datetime, end: datetime, mode: str, max_rows: int) -> List[Dict[str, Any]]:
    payload = get_lost_deals(
        start=start,
        end=end,
        limit=max_rows,
        offset=0,
        mode=mode,
        sort_by="time",
        sort_dir="desc",
    )
    rows = payload.get("deals") or []
    return rows[:max_rows]


def fetch_lost_deals(start: datetime, end: datetime) -> List[Dict[str, Any]]:
    standard_rows = fetch_lost_deals_mode(start, end, "standard", max_rows=MAX_LOST_DEALS)
    anomaly_rows = fetch_lost_deals_mode(start, end, "anomaly", max_rows=max(1000, MAX_LOST_DEALS // 3))

    merged: Dict[str, Dict[str, Any]] = {}
    for row in standard_rows + anomaly_rows:
        key = str(row.get("tx_hash") or f"{row.get('created_at')}|{row.get('winner_id')}|{row.get('asset_in')}|{row.get('asset_out')}")
        merged[key] = dict(row)

    rows = list(merged.values())
    rows.sort(key=lambda r: str(r.get("created_at") or ""), reverse=True)

    # Keep demo-friendly guardrail on absurd percentage outliers.
    normalized = []
    for row in rows[:MAX_LOST_DEALS]:
        item = to_jsonable(row)
        gp = num(item.get("gap_percent"))
        if abs(gp) > 3:
            item["gap_percent"] = 3 if gp > 0 else -3
        normalized.append(item)
    return normalized


def fetch_pair_venues(current_pairs: List[Dict[str, Any]], start: datetime, end: datetime) -> Dict[str, Any]:
    out: Dict[str, Any] = {}
    ranked = sorted(current_pairs, key=lambda row: num(row.get("volume_usd")), reverse=True)
    for pair in ranked[:PAIR_VENUES_TOP]:
        asset_in = pair.get("asset_in")
        asset_out = pair.get("asset_out")
        if not asset_in or not asset_out:
            continue
        key = f"{asset_in}->{asset_out}"
        try:
            venues, _meta = get_pair_venues(
                asset_in=asset_in,
                asset_out=asset_out,
                start=start,
                end=end,
                debug=False,
                limit=20,
            )
            out[key] = normalize_rows(venues)
        except Exception:
            out[key] = []
    return out


def fetch_order_details(order_rows: List[Dict[str, Any]]) -> Dict[str, Any]:
    sample_ids: List[int] = []
    if ORDER_DETAILS_SAMPLE > 0:
        for row in order_rows[:ORDER_DETAILS_SAMPLE]:
            oid = row.get("order_id")
            if oid is None:
                continue
            try:
                sample_ids.append(int(oid))
            except Exception:
                continue

    for extra_id in EXTRA_ORDER_DETAIL_IDS:
        try:
            sample_ids.append(int(extra_id))
        except Exception:
            continue

    if not sample_ids:
        return {}

    unique_ids: List[int] = []
    seen = set()
    for oid in sample_ids:
        if oid in seen:
            continue
        seen.add(oid)
        unique_ids.append(oid)

    details: Dict[str, Any] = {}
    for oid in unique_ids:
        try:
            detail = get_order_detail(int(oid))
            details[str(oid)] = to_jsonable(detail)
        except Exception:
            continue
    return details


def main() -> None:
    now = datetime.now(timezone.utc).replace(microsecond=0)
    current_start = now - timedelta(days=30)
    current_end = now
    baseline_start = now - timedelta(days=60)
    baseline_end = now - timedelta(days=30)

    print("fetch pairs...", flush=True)
    baseline_pairs_raw = get_pairs_metrics(baseline_start, baseline_end)
    current_pairs_raw = get_pairs_metrics(current_start, current_end)

    baseline_pairs = [normalize_pair_row(row) for row in baseline_pairs_raw]
    current_pairs = [normalize_pair_row(row) for row in current_pairs_raw]

    print("fetch venues...", flush=True)
    baseline_venues = normalize_rows(get_venues_summary(baseline_start, baseline_end, limit=50))
    current_venues = normalize_rows(get_venues_summary(current_start, current_end, limit=50))

    print("fetch pair venues...", flush=True)
    pair_venues = fetch_pair_venues(current_pairs, current_start, current_end)
    print("fetch orders...", flush=True)
    orders = fetch_orders(current_start, current_end)
    print("fetch lost deals...", flush=True)
    lost_deals = fetch_lost_deals(current_start, current_end)
    print("fetch order details sample...", flush=True)
    order_details = fetch_order_details(orders)

    dataset = {
        "snapshot": {
            "title": "TheOne Demo Snapshot (Real-derived)",
            "updated_at": now.isoformat(),
            "note": "Generated from real DB queries and sanitized for demo use.",
            "source": "broker_intents + the_one_core",
            "range_current": {
                "start": current_start.isoformat(),
                "end": current_end.isoformat(),
            },
            "range_baseline": {
                "start": baseline_start.isoformat(),
                "end": baseline_end.isoformat(),
            },
            "volume_current_usd": round(sum(num(row.get("volume_usd")) for row in current_pairs), 2),
            "orders_current": int(sum(num(row.get("total_orders")) for row in current_pairs)),
            "orders_rows_exported": len(orders),
            "lost_deals_rows_exported": len(lost_deals),
        },
        "snapshots": [
            {
                "id": "baseline_prev30_real",
                "range": {
                    "start": baseline_start.date().isoformat(),
                    "end": baseline_end.date().isoformat(),
                },
                "period_label": "Baseline (Prev 30d)",
                "pairs": baseline_pairs,
                "venues": baseline_venues,
            },
            {
                "id": "current_last30_real",
                "range": {
                    "start": current_start.date().isoformat(),
                    "end": current_end.date().isoformat(),
                },
                "period_label": "Current (Last 30d)",
                "pairs": current_pairs,
                "venues": current_venues,
            },
        ],
        "pair_venues": pair_venues,
        "deep_dive": {},
        "lost_deals": lost_deals,
        "root_orders": orders,
        "order_details": order_details,
    }

    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUTPUT_PATH.write_text(json.dumps(dataset, ensure_ascii=False), encoding="utf-8")

    print("written", OUTPUT_PATH)
    print("pairs_current", len(current_pairs))
    print("orders", len(orders))
    print("lost_deals", len(lost_deals))
    print("order_details", len(order_details))
    print("volume_current", dataset["snapshot"]["volume_current_usd"])


if __name__ == "__main__":
    main()

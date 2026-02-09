from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, ConfigDict


class OrderListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    order_id: Optional[int] = None
    pair: Optional[str] = None
    route: Optional[str] = None
    side_id: Optional[int] = None
    side: Optional[str] = None
    created_at: Optional[datetime] = None
    raw_est: Optional[Decimal] = None
    gross_est_out: Optional[Decimal] = None
    exec_out: Optional[Decimal] = None
    exec_out_usd: Optional[Decimal] = None
    unfilled: Optional[Decimal] = None
    solver_fee_out: Optional[Decimal] = None
    solver_fee_pct: Optional[Decimal] = None
    gap: Optional[Decimal] = None
    miss_pct: Optional[Decimal] = None
    latency_ms: Optional[float] = None
    venue: Optional[str] = None
    venue_id: Optional[int] = None
    status: Optional[int] = None
    network_fee_usd: Optional[Decimal] = None
    net_profit_usd: Optional[Decimal] = None
    fee: Optional[Decimal] = None
    fee_usd: Optional[Decimal] = None
    quote_id: Optional[str] = None
    tx_hash: Optional[str] = None
    quote_hash: Optional[str] = None
    intent_hash: Optional[str] = None
    partner_id: Optional[str] = None
    wait_ms: Optional[float] = None
    deadline: Optional[str] = None
    hops_count: Optional[int] = None
    is_multi_hop: Optional[bool] = None
    quote_latency_ms: Optional[float] = None


class OrdersResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    orders: List[OrderListItem]


class PaginationMeta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    page: int
    page_size: int
    total_pages: int
    total_items: int
    has_next: bool


class OrdersAllResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    orders: List[OrderListItem]
    pagination: PaginationMeta


class MatchItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: Optional[int] = None
    created_at: Optional[datetime] = None
    status: Optional[int] = None
    filled_price: Optional[Decimal] = None
    filled_amount: Optional[Decimal] = None
    filled_value_usd: Optional[Decimal] = None
    network_fee_usd: Optional[Decimal] = None
    venue_id: Optional[int] = None
    venue: Optional[str] = None
    external_order_id: Optional[str] = None
    tx_hash: Optional[str] = None
    error_message: Optional[str] = None


class OrderMatchesResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    order_id: int
    matches: List[MatchItem]


class HopMatchesItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    order_id: int
    matches: List[MatchItem]


class OrderExecutionTree(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    hops: List[OrderListItem]
    hop_matches: List[HopMatchesItem]


class OrderDetailResponse(BaseModel):
    model_config = ConfigDict(extra="allow")

    order: Optional[Dict[str, Any]] = None
    matches: Optional[List[Dict[str, Any]]] = None
    tree: Optional[OrderExecutionTree] = None
    meta: Optional[Dict[str, Any]] = None


class PairMetrics(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    asset_in: Optional[str] = None
    asset_out: Optional[str] = None
    chain_pairs: Optional[List[Dict[str, Any]]] = None
    total_orders: Optional[int] = None
    neg_rate: Optional[Decimal] = None
    miss_p90: Optional[Decimal] = None
    miss_w_mean: Optional[Decimal] = None
    p90_latency: Optional[float] = None
    total_exec_amount: Optional[Decimal] = None
    total_target_net: Optional[Decimal] = None
    market_orders: Optional[int] = None
    limit_orders: Optional[int] = None
    anomaly_count: Optional[int] = None
    volume_usd: Optional[Decimal] = None
    total_fees: Optional[Decimal] = None
    net_profit_usd: Optional[Decimal] = None
    recommended_fee: Optional[Decimal] = None
    fee_room_gap_percent: Optional[Decimal] = None
    fee_room_original_fee_percent: Optional[Decimal] = None
    fee_room_required_fee_percent: Optional[Decimal] = None
    fee_room_winnable_volume_usd: Optional[Decimal] = None
    fee_room_total_lost_volume_usd: Optional[Decimal] = None
    is_anomaly: Optional[bool] = None
    anomaly_reasons: Optional[List[str]] = None
    dominant_venue: Optional[str] = None
    dominant_venue_share: Optional[Decimal] = None
    total_match_volume_usd: Optional[Decimal] = None
    dominant_venue_volume_usd: Optional[Decimal] = None


class PairDelta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    neg_rate: Optional[Decimal] = None
    miss_p90: Optional[Decimal] = None
    miss_w_mean: Optional[Decimal] = None
    p90_latency: Optional[float] = None
    total_orders: Optional[int] = None
    dominant_venue_share: Optional[Decimal] = None


class PairRecord(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    pair_key: Optional[str] = None
    asset_in: Optional[str] = None
    asset_out: Optional[str] = None
    period_a: Optional[PairMetrics] = None
    period_b: Optional[PairMetrics] = None
    delta: Optional[PairDelta] = None


class PairsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    period_a: List[PairMetrics]
    period_b: List[PairMetrics]
    pairs: List[PairRecord]
    meta: Optional[Dict[str, Any]] = None


class PairVenueMetrics(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    venue: Optional[str] = None
    total_orders: Optional[int] = None
    match_count: Optional[int] = None
    volume_usd: Optional[Decimal] = None
    core_orders: Optional[int] = None
    market_orders: Optional[int] = None
    limit_orders: Optional[int] = None
    net_profit_usd: Optional[Decimal] = None
    volume_share: Optional[Decimal] = None
    miss_p90: Optional[Decimal] = None
    miss_w_mean: Optional[Decimal] = None
    neg_rate: Optional[Decimal] = None
    p90_latency: Optional[float] = None


class PairVenuesResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    pair_key: Optional[str] = None
    venues: List[PairVenueMetrics]
    meta: Optional[Dict[str, Any]] = None


class LostDealItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    tx_hash: Optional[str] = None
    created_at: Optional[datetime] = None
    asset_in_chain: Optional[str] = None
    asset_in: Optional[str] = None
    asset_out: Optional[str] = None
    asset_out_chain: Optional[str] = None
    tx_volume_usd: Optional[Decimal] = None
    winner_id: Optional[str] = None
    winner_price: Optional[Decimal] = None
    our_price: Optional[Decimal] = None
    gap_abs: Optional[Decimal] = None
    gap_percent: Optional[Decimal] = None
    original_fee: Optional[Decimal] = None
    required_fee: Optional[Decimal] = None
    is_winnable: Optional[bool] = None


class LostDealsSummary(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    total_lost_volume_usd: Optional[Decimal] = None
    winnable_volume_usd: Optional[Decimal] = None
    anomalies_count: Optional[int] = None
    anomalies_volume_usd: Optional[Decimal] = None
    standard_count: Optional[int] = None


class LostDealsResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    deals: List[LostDealItem]
    pagination: PaginationMeta
    summary: Optional[LostDealsSummary] = None


class LostDealsDeepDiveMetrics(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    count: int
    total_volume_usd: Optional[Decimal] = None
    weighted_mean_gap: Optional[Decimal] = None
    avg_risk_p90: Optional[Decimal] = None
    winnable_vol_usd: Optional[Decimal] = None
    min_gap: Optional[Decimal] = None
    max_gap: Optional[Decimal] = None
    low_data: Optional[bool] = None


class LostDealsDeepDiveResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    group_by: str
    asset_in: str
    asset_out: str
    asset_in_chain: Optional[str] = None
    asset_out_chain: Optional[str] = None
    groups: Dict[str, LostDealsDeepDiveMetrics]


class LostDealsRouteMetrics(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    total_vol: Optional[Decimal] = None
    winnable_vol: Optional[Decimal] = None
    avg_yield: Optional[Decimal] = None
    avg_gap: Optional[Decimal] = None
    min_gap: Optional[Decimal] = None
    max_gap: Optional[Decimal] = None
    count: int
    top_winner: Optional[str] = None
    top_winner_share: Optional[Decimal] = None
    risk_p90: Optional[Decimal] = None


class LostDealsRouteBucket(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    bucket_id: int
    bucket: str
    vol: Optional[Decimal] = None
    winnable_vol: Optional[Decimal] = None
    avg_yield: Optional[Decimal] = None
    avg_gap: Optional[Decimal] = None
    min_gap: Optional[Decimal] = None
    max_gap: Optional[Decimal] = None
    count: int
    top_winner: Optional[str] = None
    top_winner_share: Optional[Decimal] = None
    risk_p90: Optional[Decimal] = None
    status: Optional[str] = None
    is_low_data: bool


class LostDealsRouteItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    route_key: str
    route_meta: Dict[str, Optional[str]]
    metrics: LostDealsRouteMetrics
    buckets: List[LostDealsRouteBucket]


class LostDealsRoutesResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    period: "PeriodWindow"
    routes: List[LostDealsRouteItem]


class PeriodWindow(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    start: datetime
    end: datetime


class VenueDelta(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    p90_latency: Optional[float] = None
    volume_usd: Optional[Decimal] = None
    volume_share: Optional[Decimal] = None
    total_orders: Optional[int] = None
    match_count: Optional[int] = None


class VenueCompareRecord(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    venue: Optional[str] = None
    period_a: Optional[PairVenueMetrics] = None
    period_b: Optional[PairVenueMetrics] = None
    delta: Optional[VenueDelta] = None


class VenuesResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    period: PeriodWindow
    venues: List[PairVenueMetrics]
    meta: Optional[Dict[str, Any]] = None


class VenuesCompareResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    period_a: PeriodWindow
    period_b: PeriodWindow
    venues: List[VenueCompareRecord]
    meta: Optional[Dict[str, Any]] = None

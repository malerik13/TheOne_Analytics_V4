from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import List, Optional

from pydantic import BaseModel, ConfigDict


class OrderListItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    order_id: Optional[int] = None
    created_at: Optional[datetime] = None
    raw_est: Optional[Decimal] = None
    exec_out: Optional[Decimal] = None
    exec_out_usd: Optional[Decimal] = None
    unfilled: Optional[Decimal] = None
    gap: Optional[Decimal] = None
    miss_pct: Optional[Decimal] = None
    latency_ms: Optional[float] = None
    venue: Optional[str] = None
    venue_id: Optional[str] = None
    status: Optional[int] = None
    network_fee_usd: Optional[Decimal] = None
    net_profit_usd: Optional[Decimal] = None
    fee: Optional[Decimal] = None
    fee_usd: Optional[Decimal] = None


class OrdersResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    orders: List[OrderListItem]

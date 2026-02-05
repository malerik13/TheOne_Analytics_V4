from __future__ import annotations

from decimal import Decimal
from typing import List, Optional
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class OrderbookLevel(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    price: Decimal
    amount: Decimal


class SimulationRequest(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    amount_in_usd: Decimal
    side: Literal["BID", "ASK"]
    coinbase_fee_bps: Decimal = Field(default=Decimal("10.0"))
    coinbase_book: List[OrderbookLevel]
    theone_fact: Optional[dict] = None


class ExecutionResult(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    gross_amount: Decimal
    avg_price_gross: Decimal
    fee_paid_usd: Decimal
    net_amount: Decimal


class ComparisonReport(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    coinbase_exec: ExecutionResult
    theone_exec: Optional[ExecutionResult]
    alpha_bps: Decimal
    savings_usd: Decimal

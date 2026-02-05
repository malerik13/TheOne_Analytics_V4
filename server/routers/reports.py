from __future__ import annotations

from decimal import Decimal
from typing import Any, Dict, Optional

from fastapi import APIRouter, HTTPException

from server.schemas.simulation import ComparisonReport, ExecutionResult, SimulationRequest
from server.services.simulation import MarketSimulator

router = APIRouter()


def _to_decimal(value: object) -> Decimal:
    if isinstance(value, Decimal):
        return value
    if value is None:
        raise ValueError("Decimal value is required")
    return Decimal(str(value))


def _build_theone_exec(theone_fact: Optional[Dict[str, Any]]) -> Optional[ExecutionResult]:
    if not theone_fact:
        return None
    net_amount = _to_decimal(theone_fact.get("net_amount"))
    gross_price = _to_decimal(theone_fact.get("gross_price"))
    return ExecutionResult(
        gross_amount=net_amount,
        avg_price_gross=gross_price,
        fee_paid_usd=Decimal("0"),
        net_amount=net_amount,
    )


@router.post("/simulate-preview", response_model=ComparisonReport)
def simulate_preview(payload: SimulationRequest) -> ComparisonReport:
    simulator = MarketSimulator()
    try:
        coinbase_exec = simulator.simulate_execution(
            [(level.price, level.amount) for level in payload.coinbase_book],
            payload.amount_in_usd,
            payload.coinbase_fee_bps,
            payload.side,
        )
        theone_exec = _build_theone_exec(payload.theone_fact)
        if theone_exec is not None:
            ref_price = theone_exec.avg_price_gross
            savings_usd = (theone_exec.net_amount - coinbase_exec.net_amount) * ref_price
            alpha_bps = (
                (savings_usd / _to_decimal(payload.amount_in_usd)) * Decimal("10000")
                if payload.amount_in_usd != 0
                else Decimal("0")
            )
        else:
            savings_usd = Decimal("0")
            alpha_bps = Decimal("0")
    except (ValueError, ZeroDivisionError) as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    return ComparisonReport(
        coinbase_exec=coinbase_exec,
        theone_exec=theone_exec,
        alpha_bps=alpha_bps,
        savings_usd=savings_usd,
    )

from __future__ import annotations

from decimal import Decimal
from typing import Iterable, Sequence, Tuple

from server.schemas.simulation import ExecutionResult


_DECIMAL_ZERO = Decimal("0")


def _to_decimal(value: object) -> Decimal:
    if isinstance(value, Decimal):
        return value
    if value is None:
        raise ValueError("Decimal value is required")
    return Decimal(str(value))


def _normalize_side(side: str) -> str:
    value = str(side).strip().upper()
    if value == "BID":
        return "BID"
    if value == "ASK":
        return "ASK"
    raise ValueError(f"Unsupported side: {side}")


def _safe_divide(numerator: Decimal, denominator: Decimal) -> Decimal:
    if denominator == _DECIMAL_ZERO:
        raise ZeroDivisionError("Division by zero")
    return numerator / denominator


class MarketSimulator:
    def simulate_execution(
        self,
        book: Sequence[Tuple[Decimal, Decimal]],
        amount_usd: Decimal,
        fee_bps: Decimal,
        side: str,
    ) -> ExecutionResult:
        normalized_side = _normalize_side(side)
        remaining_usd = _to_decimal(amount_usd)
        if remaining_usd <= _DECIMAL_ZERO:
            raise ValueError("amount_usd must be positive")

        if not book:
            raise ValueError("Orderbook is empty")

        levels: list[Tuple[Decimal, Decimal]] = []
        for price, amount in book:
            price_dec = _to_decimal(price)
            amount_dec = _to_decimal(amount)
            if price_dec <= _DECIMAL_ZERO or amount_dec <= _DECIMAL_ZERO:
                continue
            levels.append((price_dec, amount_dec))

        if not levels:
            raise ValueError("Orderbook has no valid levels")

        reverse = normalized_side == "ASK"
        levels.sort(key=lambda row: row[0], reverse=reverse)

        total_tokens = _DECIMAL_ZERO
        total_spent = _DECIMAL_ZERO

        for price_dec, amount_dec in levels:
            if remaining_usd <= _DECIMAL_ZERO:
                break
            cost = price_dec * amount_dec
            if remaining_usd >= cost:
                total_tokens += amount_dec
                total_spent += cost
                remaining_usd -= cost
            else:
                qty = _safe_divide(remaining_usd, price_dec)
                total_tokens += qty
                total_spent += remaining_usd
                remaining_usd = _DECIMAL_ZERO
                break

        if remaining_usd > _DECIMAL_ZERO:
            raise ValueError("Insufficient liquidity")
        if total_tokens <= _DECIMAL_ZERO:
            raise ValueError("Execution resulted in zero amount")

        avg_price_gross = _safe_divide(total_spent, total_tokens)
        fee_rate = _safe_divide(_to_decimal(fee_bps), Decimal("10000"))
        fee_tokens = total_tokens * fee_rate
        fee_paid_usd = fee_tokens * avg_price_gross
        net_amount = total_tokens - fee_tokens

        return ExecutionResult(
            gross_amount=total_tokens,
            avg_price_gross=avg_price_gross,
            fee_paid_usd=fee_paid_usd,
            net_amount=net_amount,
        )

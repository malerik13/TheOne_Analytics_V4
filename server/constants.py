import os
from enum import IntEnum


class OrderStatus(IntEnum):
    PENDING = 1  # Synced with /docs/[META-CONST]order_statuses.md
    OPEN = 2  # Synced with /docs/[META-CONST]order_statuses.md
    CANCELED = 3  # Synced with /docs/[META-CONST]order_statuses.md
    PARTIAL_CANCELED = 4  # Synced with /docs/[META-CONST]order_statuses.md
    PARTIAL_FILLED = 5  # Synced with /docs/[META-CONST]order_statuses.md
    FILLED = 6  # Synced with /docs/[META-CONST]order_statuses.md
    EXPIRED = 7  # Synced with /docs/[META-CONST]order_statuses.md
    FAILED = 8  # Synced with /docs/[META-CONST]order_statuses.md
    PROCESSING = 9  # Synced with /docs/[META-CONST]order_statuses.md


class OrderType(IntEnum):
    MARKET = 1  # Synced with /docs/[META-CONST]order_types.md
    LIMIT = 2  # Synced with /docs/[META-CONST]order_types.md


class OrderSide(IntEnum):
    ASK = 1  # Synced with /docs/[META-CONST]order_sides.md
    BID = 2  # Synced with /docs/[META-CONST]order_sides.md


class LiquiditySource(IntEnum):
    UNDEFINED = 0  # Synced with /docs/[META-CONST]liquidity_sources.md
    UNISWAP_V2 = 1  # Synced with /docs/[META-CONST]liquidity_sources.md
    UNISWAP_V3 = 2  # Synced with /docs/[META-CONST]liquidity_sources.md
    UNISWAP_V4 = 3  # Synced with /docs/[META-CONST]liquidity_sources.md
    BINANCE = 5  # Synced with /docs/[META-CONST]liquidity_sources.md
    BYBIT = 6  # Synced with /docs/[META-CONST]liquidity_sources.md
    GATE = 7  # Synced with /docs/[META-CONST]liquidity_sources.md
    MEXC = 8  # Synced with /docs/[META-CONST]liquidity_sources.md
    PANCAKESWAP_V2 = 9  # Synced with /docs/[META-CONST]liquidity_sources.md (PANCAKESWAP V2)
    PANCAKESWAP_V3 = 10  # Synced with /docs/[META-CONST]liquidity_sources.md (PANCAKESWAP V3)


class LiquidityType(IntEnum):
    UNDEFINED = 0  # Synced with /docs/[META-CONST]liquidity_types.md
    CEX = 1  # Synced with /docs/[META-CONST]liquidity_types.md
    DEX = 2  # Synced with /docs/[META-CONST]liquidity_types.md
    USER = 4  # Synced with /docs/[META-CONST]liquidity_types.md
    CUSTOM = 5  # Synced with /docs/[META-CONST]liquidity_types.md
    DEX_BSC = 6  # Synced with /docs/[META-CONST]liquidity_types.md
    DEX_ETH = 7  # Synced with /docs/[META-CONST]liquidity_types.md
    DEX_POLYGON = 8  # Synced with /docs/[META-CONST]liquidity_types.md
    DEX_BSC_TESTNET = 9  # Synced with /docs/[META-CONST]liquidity_types.md
    DEX_ETH_TESTNET = 10  # Synced with /docs/[META-CONST]liquidity_types.md
    DEX_POLYGON_TESTNET = 11  # Synced with /docs/[META-CONST]liquidity_types.md


class MotionType(IntEnum):
    DEPOSIT_APPROVED = 1  # Synced with /docs/[META-CONST]motion_types.md
    NEW_WITHDRAW = 2  # Synced with /docs/[META-CONST]motion_types.md
    WITHDRAW_COMPLETED = 3  # Synced with /docs/[META-CONST]motion_types.md
    WITHDRAW_FAILED = 4  # Synced with /docs/[META-CONST]motion_types.md
    PENDING_DEPOSIT = 5  # Synced with /docs/[META-CONST]motion_types.md
    SWAP_INITIATION = 6  # Synced with /docs/[META-CONST]motion_types.md
    SWAP_FILLED = 7  # Synced with /docs/[META-CONST]motion_types.md
    SWAP_FAILED = 8  # Synced with /docs/[META-CONST]motion_types.md
    SWAP_CANCELLED = 9  # Synced with /docs/[META-CONST]motion_types.md
    SWAP_FEE_DISTRIBUTION = 10  # Synced with /docs/[META-CONST]motion_types.md
    WITHDRAW_FEE = 11  # Synced with /docs/[META-CONST]motion_types.md
    WITHDRAW_FEE_ROLLBACK = 12  # Synced with /docs/[META-CONST]motion_types.md
    WITHDRAW_NETWORK_FEE_CORRECTION = 13  # Synced with /docs/[META-CONST]motion_types.md
    INTERNAL_TRANSFER_INITIATION = 14  # Synced with /docs/[META-CONST]motion_types.md
    INTERNAL_TRANSFER_COMPLETED = 15  # Synced with /docs/[META-CONST]motion_types.md
    INTERNAL_TRANSFER_FAILED = 16  # Synced with /docs/[META-CONST]motion_types.md
    REFERRAL_FEE_CLAIMED = 17  # Synced with /docs/[META-CONST]motion_types.md
    VOUCHER_USED = 18  # Synced with /docs/[META-CONST]motion_types.md
    COMPARE_FEE_CHARGED = 19  # Synced with /docs/[META-CONST]motion_types.md
    DEX_ONLY_BALANCE_IMPORTED = 20  # Synced with /docs/[META-CONST]motion_types.md
    CEX_CURRENCIES_LINKED = 21  # Synced with /docs/[META-CONST]motion_types.md
    ORDER_FEE_RESERVED = 22  # Synced with /docs/[META-CONST]motion_types.md
    ORDER_FEE_REFUNDED = 23  # Synced with /docs/[META-CONST]motion_types.md
    SWAP_FEE_REFUNDED = 24  # Synced with /docs/[META-CONST]motion_types.md
    NETWORK_FEE_CHARGED = 25  # Synced with /docs/[META-CONST]motion_types.md


ANOMALY_MISS_ABS_THRESHOLD = 0.01
ANOMALY_LATENCY_MS_THRESHOLD = 15000
ANOMALY_NEGATIVE_PROFIT_ENABLED = True

OUR_SOLVER_ID = os.getenv("OUR_SOLVER_ID", "onedevsolver.near")

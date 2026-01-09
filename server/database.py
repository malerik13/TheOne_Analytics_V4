import os
from typing import Dict

from dotenv import load_dotenv
from psycopg2.pool import SimpleConnectionPool


load_dotenv()


def _env(name: str, default: str) -> str:
    return os.getenv(name, default)


_BROKER_DB_CONFIG = {
    "host": _env("DB_BROKER_HOST", "10.50.0.2"),
    "port": int(_env("DB_BROKER_PORT", "5432")),
    "dbname": _env("DB_BROKER_NAME", "broker_intents"),
    "user": _env("DB_BROKER_USER", "broker_intents_ro"),
    "password": _env("DB_BROKER_PASS", "tGQ_h8cw92dACwJw"),
}

_CORE_DB_CONFIG = {
    "host": _env("DB_CORE_HOST", "10.50.0.2"),
    "port": int(_env("DB_CORE_PORT", "5432")),
    "dbname": _env("DB_CORE_NAME", "the_one_core"),
    "user": _env("DB_CORE_USER", "the_one_core_ro"),
    "password": _env("DB_CORE_PASS", "fekT_GNd18Bl3a32"),
}


_BROKER_POOL = SimpleConnectionPool(minconn=1, maxconn=10, **_BROKER_DB_CONFIG)
_CORE_POOL = SimpleConnectionPool(minconn=1, maxconn=10, **_CORE_DB_CONFIG)


def get_pools() -> Dict[str, SimpleConnectionPool]:
    return {"broker_intents": _BROKER_POOL, "the_one_core": _CORE_POOL}


def close_pools() -> None:
    _BROKER_POOL.closeall()
    _CORE_POOL.closeall()

from contextlib import contextmanager
from decimal import Decimal
import pymysql
from pymysql.cursors import DictCursor
from backend.config import settings


def _normalize_row(row):
    if not isinstance(row, dict):
        return row
    out = {}
    for k, v in row.items():
        if isinstance(v, Decimal):
            out[k] = float(v)
        elif hasattr(v, "isoformat"):
            out[k] = v.isoformat()
        else:
            out[k] = v
    return out


def get_connection(include_db: bool = True):
    kwargs = dict(
        host=settings.MYSQL_HOST,
        port=settings.MYSQL_PORT,
        user=settings.MYSQL_USER,
        password=settings.MYSQL_PASSWORD,
        charset="utf8mb4",
        cursorclass=DictCursor,
        autocommit=False,
    )
    if include_db:
        kwargs["database"] = settings.MYSQL_DATABASE
    return pymysql.connect(**kwargs)


@contextmanager
def db_transaction():
    conn = get_connection(include_db=True)
    try:
        with conn.cursor() as cursor:
            yield conn, cursor
        conn.commit()
    except Exception:
        conn.rollback()
        raise
    finally:
        conn.close()


def fetch_all(sql: str, params=None):
    conn = get_connection(include_db=True)
    try:
        with conn.cursor() as cur:
            cur.execute(sql, params or ())
            return [_normalize_row(r) for r in cur.fetchall()]
    finally:
        conn.close()


def fetch_one(sql: str, params=None):
    conn = get_connection(include_db=True)
    try:
        with conn.cursor() as cur:
            cur.execute(sql, params or ())
            row = cur.fetchone()
            return _normalize_row(row) if row else None
    finally:
        conn.close()


def execute_write(sql: str, params=None):
    with db_transaction() as (_conn, cur):
        cur.execute(sql, params or ())
        return cur.lastrowid

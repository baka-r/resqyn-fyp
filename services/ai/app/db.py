"""Database access of the AI service: parameterised reads under a role that cannot write."""

from collections.abc import Sequence
from typing import Any

import psycopg
from psycopg.rows import dict_row


def read_options(role: str) -> str:
    return (
        "-c search_path=resqyn,public "
        f"-c role={role} "
        "-c default_transaction_read_only=on "
        "-c statement_timeout=5000"
    )


class Database:
    def __init__(self, url: str, role: str) -> None:
        self._url = url
        self._options = read_options(role)

    def query(self, sql: str, params: Sequence[Any] | dict[str, Any] = ()) -> list[dict[str, Any]]:
        # One short-lived connection per call: questions are rare compared with a pool's cost here.
        with (
            psycopg.connect(self._url, options=self._options, row_factory=dict_row) as connection,
            connection.cursor() as cursor,
        ):
            cursor.execute(sql, params)
            return cursor.fetchall()
